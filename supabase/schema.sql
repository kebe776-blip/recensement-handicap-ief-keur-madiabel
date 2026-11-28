-- ============================================================
-- Recensement des élèves en situation de handicap
-- IEF de Keur Madiabel — Académie de Kaolack
-- ============================================================
-- À exécuter dans Supabase > SQL Editor > New query, puis "Run".
-- Projet neuf recommandé. Si la table "eleves" existe déjà avec
-- une ancienne version, supprimez-la d'abord dans Table Editor.
-- ============================================================

-- 1. Extension pour retirer les accents du nom de l'école.
create extension if not exists unaccent with schema extensions;

-- 2. Table des élèves.
create table if not exists public.eleves (
  id uuid primary key default gen_random_uuid(),
  prenom text not null,
  nom text not null,
  sexe text not null,
  age integer not null,
  classe text,
  ecole text not null,
  ecole_cle text not null,
  localite text,
  type_handicap text not null,
  suivi_medical text not null,
  contact_parental text,
  observations text,
  chef_etablissement text not null,
  created_at timestamptz not null default now(),

  constraint eleves_prenom_check check (char_length(btrim(prenom)) between 1 and 80),
  constraint eleves_nom_check check (char_length(btrim(nom)) between 1 and 80),
  constraint eleves_sexe_check check (sexe in ('F', 'M')),
  constraint eleves_age_check check (age between 3 and 30),
  constraint eleves_classe_check check (classe is null or char_length(classe) <= 80),
  constraint eleves_ecole_check check (char_length(btrim(ecole)) between 1 and 120),
  constraint eleves_ecole_cle_check check (char_length(ecole_cle) between 1 and 120),
  constraint eleves_localite_check check (localite is null or char_length(localite) <= 120),
  constraint eleves_type_handicap_check check (type_handicap in ('Visuel', 'Auditif', 'Moteur')),
  constraint eleves_suivi_medical_check check (suivi_medical in ('Consultation', 'Ordonnance', 'Consultation et Ordonnance', 'Aucun')),
  constraint eleves_contact_parental_check check (contact_parental is null or char_length(contact_parental) <= 30),
  constraint eleves_observations_check check (observations is null or char_length(observations) <= 1000),
  constraint eleves_chef_etablissement_check check (char_length(btrim(chef_etablissement)) between 1 and 120)
);

-- 3. Index pour charger rapidement les élèves d'une école.
create index if not exists eleves_ecole_cle_created_at_idx
  on public.eleves (ecole_cle, created_at desc);

-- 4. Calcul automatique de ecole_cle :
--    minuscules, sans accents, espaces normalisés.
create or replace function public.eleves_set_ecole_cle()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  new.ecole_cle := lower(btrim(regexp_replace(unaccent(new.ecole), '\s+', ' ', 'g')));
  return new;
end;
$$;

drop trigger if exists eleves_set_ecole_cle on public.eleves;
create trigger eleves_set_ecole_cle
before insert or update of ecole on public.eleves
for each row execute function public.eleves_set_ecole_cle();

-- Recalcule les clés des lignes déjà présentes, si la table existait.
update public.eleves set ecole = ecole;

-- 5. Sécurité :
--    lecture et ajout autorisés au public (rôle anon),
--    modification et suppression interdites.
alter table public.eleves enable row level security;

drop policy if exists eleves_select_anon on public.eleves;
create policy eleves_select_anon
  on public.eleves
  for select
  to anon
  using (true);

drop policy if exists eleves_insert_anon on public.eleves;
create policy eleves_insert_anon
  on public.eleves
  for insert
  to anon
  with check (true);

grant usage on schema public to anon;
revoke all on public.eleves from anon;
grant select, insert on public.eleves to anon;

-- Aucun droit update/delete pour anon : les corrections se font
-- dans le tableau de bord Supabase (Table Editor), pas depuis le site.

-- ============================================================
-- Fin du script
-- ============================================================
