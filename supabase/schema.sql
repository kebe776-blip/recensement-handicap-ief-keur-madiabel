-- ============================================================
-- Recensement des élèves en situation de handicap
-- IEF de Keur Madiabel — Académie de Kaolack
-- ============================================================
-- À exécuter dans Supabase > SQL Editor > New query, puis "Run".
-- Le script est idempotent : il met à jour une table "eleves" existante.
-- ============================================================

-- 1. Extension pour retirer les accents du nom de l'école.
create extension if not exists unaccent with schema extensions;

-- 2. Table des élèves.
create table if not exists public.eleves (
  id uuid primary key default gen_random_uuid(),
  prenom text,
  nom text,
  sexe text,
  age integer,
  classe text,
  ecole text not null,
  ecole_cle text not null,
  localite text,
  type_handicap text,
  suivi_medical text,
  contact_parental text,
  observations text,
  chef_etablissement text not null,
  aucun_eleve boolean not null default false,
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
  constraint eleves_chef_etablissement_check check (char_length(btrim(chef_etablissement)) between 1 and 120),
  constraint eleves_aucun_eleve_check check (
    (aucun_eleve = false
      and prenom is not null and nom is not null and sexe is not null and age is not null
      and type_handicap is not null and suivi_medical is not null)
    or
    (aucun_eleve = true
      and prenom is null and nom is null and sexe is null and age is null
      and classe is null and localite is null and type_handicap is null
      and suivi_medical is null and contact_parental is null and observations is null)
  )
);

-- 2b. Mise à jour d'une table existante : les champs élèves deviennent
--     facultatifs uniquement pour la déclaration « Aucun élève ».
alter table public.eleves alter column prenom drop not null;
alter table public.eleves alter column nom drop not null;
alter table public.eleves alter column sexe drop not null;
alter table public.eleves alter column age drop not null;
alter table public.eleves alter column type_handicap drop not null;
alter table public.eleves alter column suivi_medical drop not null;
alter table public.eleves add column if not exists aucun_eleve boolean not null default false;

alter table public.eleves drop constraint if exists eleves_aucun_eleve_check;
alter table public.eleves add constraint eleves_aucun_eleve_check check (
  (aucun_eleve = false
    and prenom is not null and nom is not null and sexe is not null and age is not null
    and type_handicap is not null and suivi_medical is not null)
  or
  (aucun_eleve = true
    and prenom is null and nom is null and sexe is null and age is null
    and classe is null and localite is null and type_handicap is null
    and suivi_medical is null and contact_parental is null and observations is null)
);

-- 3. Index pour charger rapidement les élèves d'une école.
create index if not exists eleves_ecole_cle_created_at_idx
  on public.eleves (ecole_cle, created_at desc);

-- Une seule déclaration « Aucun élève » par école.
create unique index if not exists eleves_aucun_eleve_ecole_cle_unique
  on public.eleves (ecole_cle)
  where aucun_eleve = true;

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
