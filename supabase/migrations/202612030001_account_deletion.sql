-- Suppression de compte (exigence Google Play) : l'historique est conservé, anonymisé.
--
-- La route `POST /api/account/delete` supprime l'utilisateur d'Auth avec la clé
-- service role. Jusqu'ici, tout partait en cascade depuis `auth.users` :
-- réservations et paiements disparaissaient, y compris de l'historique de
-- l'autre partie (l'hôte perdait la réservation d'un voyageur parti).
--
-- Désormais, la ligne reste et la personne supprimée est mise à null :
--   - bookings : voyageur, hôte et annonce (l'annonce d'un hôte supprimé part
--     avec lui) ;
--   - payments : payeur ;
--   - conversations et messages : l'interlocuteur restant garde le fil, affiché
--     avec « Membre supprimé ».
--
-- Les policies existantes comparent ces colonnes à `auth.uid()` : une valeur
-- nulle ne correspond à personne, la ligne n'est donc plus lisible que par
-- l'autre partie et par les administrateurs.

-- Retire toute clé étrangère existante sur ces colonnes, quel que soit son nom,
-- avant de les recréer en `on delete set null`.
do $$
declare
  target record;
begin
  for target in
    select rel.relname as table_name, con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace and nsp.nspname = 'public'
    join pg_attribute att
      on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
    where con.contype = 'f'
      and (rel.relname::text, att.attname::text) in (
        ('bookings', 'listing_id'), ('bookings', 'guest_id'), ('bookings', 'host_id'),
        ('payments', 'user_id'),
        ('conversations', 'guest_id'), ('conversations', 'host_id'),
        ('messages', 'sender_id')
      )
  loop
    execute format('alter table public.%I drop constraint %I', target.table_name, target.conname);
  end loop;
end
$$;

-- Réservations
alter table public.bookings
  alter column listing_id drop not null,
  alter column guest_id drop not null,
  alter column host_id drop not null;

alter table public.bookings
  add constraint bookings_listing_id_fkey
    foreign key (listing_id) references public.listings(id) on delete set null,
  add constraint bookings_guest_id_fkey
    foreign key (guest_id) references public.profiles(id) on delete set null,
  add constraint bookings_host_id_fkey
    foreign key (host_id) references public.profiles(id) on delete set null;

-- Paiements
alter table public.payments
  alter column user_id drop not null;

alter table public.payments
  add constraint payments_user_id_fkey
    foreign key (user_id) references public.profiles(id) on delete set null;

-- Conversations : le fil reste tant que l'annonce existe.
alter table public.conversations
  alter column guest_id drop not null,
  alter column host_id drop not null;

alter table public.conversations
  add constraint conversations_guest_id_fkey
    foreign key (guest_id) references public.profiles(id) on delete set null,
  add constraint conversations_host_id_fkey
    foreign key (host_id) references public.profiles(id) on delete set null;

-- Messages
alter table public.messages
  alter column sender_id drop not null;

alter table public.messages
  add constraint messages_sender_id_fkey
    foreign key (sender_id) references public.profiles(id) on delete set null;

-- On n'écrit plus dans un fil dont l'interlocuteur a supprimé son compte.
drop policy if exists "Participants send messages" on public.messages;

create policy "Participants send messages"
on public.messages for insert
with check (
  sender_id = auth.uid()
  and public.is_conversation_participant(conversation_id)
  and deleted_at is null
  and exists (
    select 1
    from public.conversations thread
    where thread.id = messages.conversation_id
      and thread.guest_id is not null
      and thread.host_id is not null
  )
  and (
    reply_to_id is null
    or exists (
      select 1
      from public.messages quoted
      where quoted.id = messages.reply_to_id
        and quoted.conversation_id = messages.conversation_id
    )
  )
);
