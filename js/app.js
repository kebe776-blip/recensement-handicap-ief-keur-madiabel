(() => {
  'use strict';

  const CONFIG = window.SUPABASE_CONFIG || {};
  const ECOLES = Array.isArray(window.ECOLES) ? window.ECOLES : [];
  const HANDICAPS = ['Visuel', 'Auditif', 'Moteur'];
  const SUIVIS = ['Consultation', 'Ordonnance', 'Consultation et Ordonnance', 'Aucun'];
  const PROFILE_KEY = 'recensement_handicap_profile_v1';
  const PAGE_SIZE = 1000;
  // Mot de passe demandé avant l'export. Protection simple côté navigateur,
  // pas une sécurité forte : le code source reste lisible par tous.
  const EXPORT_PASSWORD = 'kebson89';

  const $ = (id) => document.getElementById(id);

  const configError = $('config-error');
  const configErrorMessage = $('config-error-message');
  const setupScreen = $('setup-screen');
  const setupTitle = $('setup-title');
  const setupSubtitle = $('setup-subtitle');
  const setupForm = $('setup-form');
  const setupEcole = $('setup-ecole');
  const setupChef = $('setup-chef');
  const setupEcoleError = $('setup-ecole-error');
  const setupChefError = $('setup-chef-error');
  const setupSubmit = $('setup-submit');
  const setupNoneBtn = $('setup-none-btn');
  const setupCancel = $('setup-cancel');

  const app = $('app');
  const profileBar = $('profile-bar');
  const profileSchool = $('profile-school');
  const profileChef = $('profile-chef');
  const editProfileBtn = $('edit-profile-btn');

  const studentForm = $('student-form');
  const prenomInput = $('prenom');
  const nomInput = $('nom');
  const sexeSelect = $('sexe');
  const ageInput = $('age');
  const classeInput = $('classe');
  const localityInput = $('localite');
  const handicapSelect = $('type_handicap');
  const suiviSelect = $('suivi_medical');
  const contactInput = $('contact_parental');
  const observationsInput = $('observations');
  const submitBtn = $('submit-btn');

  const prenomError = $('prenom-error');
  const nomError = $('nom-error');
  const sexeError = $('sexe-error');
  const ageError = $('age-error');
  const classeError = $('classe-error');
  const localityError = $('localite-error');
  const handicapError = $('handicap-error');
  const suiviError = $('suivi-error');
  const contactError = $('contact-error');
  const observationsError = $('observations-error');

  const refreshBtn = $('refresh-btn');
  const exportAllBtn = $('export-all-btn');
  const exportModal = $('export-modal');
  const exportForm = $('export-form');
  const exportPassword = $('export-password');
  const exportPasswordError = $('export-password-error');
  const exportCancel = $('export-cancel');
  const exportBackdrop = $('export-modal-backdrop');
  const statTotal = $('stat-total');
  const statFilles = $('stat-filles');
  const statGarcons = $('stat-garcons');
  const recapHandicap = $('recap-handicap');
  const recapSuivi = $('recap-suivi');
  const searchInput = $('search-input');
  const toggleAllBtn = $('toggle-all-btn');
  const listStatus = $('list-status');
  const tableWrap = $('table-wrap');
  const studentsBody = $('students-body');
  const emptyState = $('empty-state');
  const emptyTitle = $('empty-title');
  const emptyText = $('empty-text');
  const emptyAction = $('empty-action');
  const listSubtitle = $('list-subtitle');
  const toast = $('toast');

  const fieldMap = {
    prenom: { input: prenomInput, error: prenomError, focus: prenomInput },
    nom: { input: nomInput, error: nomError, focus: nomInput },
    sexe: { input: sexeSelect, error: sexeError, focus: sexeSelect },
    age: { input: ageInput, error: ageError, focus: ageInput },
    classe: { input: classeInput, error: classeError, focus: classeInput },
    localite: { input: localityInput, error: localityError, focus: localityInput },
    type_handicap: { input: handicapSelect, error: handicapError, focus: handicapSelect },
    suivi_medical: { input: suiviSelect, error: suiviError, focus: suiviSelect },
    contact_parental: { input: contactInput, error: contactError, focus: contactInput },
    observations: { input: observationsInput, error: observationsError, focus: observationsInput },
  };

  const FIELD_ORDER = [
    'prenom',
    'nom',
    'sexe',
    'age',
    'classe',
    'localite',
    'type_handicap',
    'suivi_medical',
    'contact_parental',
    'observations',
  ];

  const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  let client = null;
  let profile = null;
  let students = [];
  let noStudentDeclaration = false;
  let declaringNoStudents = false;
  let showAll = false;
  let searchTerm = '';
  let loadToken = 0;
  let submitting = false;
  let toastTimer = null;

  function normalizeKey(value) {
    return String(value ?? '')
      .replace(/œ/gi, 'oe')
      .replace(/æ/gi, 'ae')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ');
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
  }

  function formatDateTime(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function csvCell(value) {
    let text = String(value ?? '');
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  function findCommune(ecole) {
    const key = normalizeKey(ecole);
    const match = ECOLES.find((item) => normalizeKey(item.nom) === key);
    return match ? match.commune : '';
  }

  function isValidPhone(value) {
    if (!/^[0-9+\s().-]+$/.test(value)) return false;
    const digits = value.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }

  function readConfig() {
    return {
      url: String(CONFIG.url || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, ''),
      anonKey: String(CONFIG.anonKey || '').trim(),
    };
  }

  function decodeJwtRole(key) {
    try {
      const parts = String(key).split('.');
      if (parts.length !== 3) return '';
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
      const payload = JSON.parse(window.atob(padded));
      return typeof payload.role === 'string' ? payload.role : '';
    } catch (error) {
      return '';
    }
  }

  function isUnsafeKey(key) {
    const text = String(key || '');
    return /^sb_secret_/i.test(text) || decodeJwtRole(text) === 'service_role';
  }

  function initSupabase() {
    const { url, anonKey } = readConfig();
    if (!url || !anonKey || /VOTRE/i.test(url) || /VOTRE/i.test(anonKey)) {
      showConfigError('Le site n\'est pas encore connecté à Supabase. Renseignez l\'URL et la clé publique dans js/config.js.');
      return false;
    }
    if (isUnsafeKey(anonKey)) {
      showConfigError('La clé saisie est une clé secrète (service_role ou sb_secret_...). Elle ne doit jamais être utilisée dans le site. Utilisez la clé anon/publishable.');
      return false;
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      showConfigError('La bibliothèque Supabase n\'a pas pu être chargée. Vérifiez que le fichier js/vendor/supabase.js est bien présent.');
      return false;
    }
    try {
      client = window.supabase.createClient(url, anonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      return true;
    } catch (error) {
      console.error('Configuration Supabase invalide', error);
      showConfigError('L\'URL ou la clé Supabase est invalide. Vérifiez le fichier js/config.js.');
      return false;
    }
  }

  function showConfigError(message) {
    configErrorMessage.textContent = message;
    configError.hidden = false;
    setupScreen.hidden = true;
    app.hidden = true;
    profileBar.hidden = true;
  }

  function loadProfile() {
    try {
      const raw = window.localStorage.getItem(PROFILE_KEY);
      if (!raw) return null;
      const stored = JSON.parse(raw);
      if (!stored || typeof stored.ecole !== 'string' || typeof stored.chef !== 'string') return null;
      const ecole = stored.ecole.trim();
      const chef = stored.chef.trim();
      if (!ecole || !chef) return null;
      return {
        ecole,
        chef,
        commune: typeof stored.commune === 'string' ? stored.commune : '',
      };
    } catch (error) {
      console.warn('Profil local illisible', error);
      return null;
    }
  }

  function saveProfile(nextProfile) {
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
      return true;
    } catch (error) {
      console.warn('Impossible d\'enregistrer le profil local', error);
      return false;
    }
  }

  function showSetupScreen(isEditing) {
    configError.hidden = true;
    setupScreen.hidden = false;
    app.hidden = true;
    profileBar.hidden = true;
    setupTitle.textContent = isEditing ? 'Modifier mon établissement' : 'Bienvenue';
    setupSubtitle.textContent = isEditing
      ? 'Modifiez le nom de votre école ou de son chef. Les élèves déjà enregistrés restent dans la base.'
      : 'Renseignez votre établissement. Ces informations resteront sur cet appareil.';
    setupSubmit.textContent = isEditing ? 'Enregistrer' : 'Commencer le recensement';
    setupCancel.hidden = !isEditing || !profile;
    setupEcole.value = profile ? profile.ecole : '';
    setupChef.value = profile ? profile.chef : '';
    clearSetupErrors();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setupEcole.focus(), 80);
  }

  function hideSetupScreen() {
    setupScreen.hidden = true;
    configError.hidden = true;
    app.hidden = false;
    profileBar.hidden = false;
  }

  function clearSetupErrors() {
    setupEcoleError.textContent = '';
    setupChefError.textContent = '';
    setupEcole.classList.remove('is-invalid');
    setupChef.classList.remove('is-invalid');
    setupEcole.removeAttribute('aria-invalid');
    setupChef.removeAttribute('aria-invalid');
  }

  function clearSetupFieldError(field) {
    if (field === 'ecole') {
      setupEcoleError.textContent = '';
      setupEcole.classList.remove('is-invalid');
      setupEcole.removeAttribute('aria-invalid');
    } else if (field === 'chef') {
      setupChefError.textContent = '';
      setupChef.classList.remove('is-invalid');
      setupChef.removeAttribute('aria-invalid');
    }
  }

  function showSetupErrors(errors) {
    if (errors.ecole) {
      setupEcoleError.textContent = errors.ecole;
      setupEcole.classList.add('is-invalid');
      setupEcole.setAttribute('aria-invalid', 'true');
    }
    if (errors.chef) {
      setupChefError.textContent = errors.chef;
      setupChef.classList.add('is-invalid');
      setupChef.setAttribute('aria-invalid', 'true');
    }
    if (errors.ecole) setupEcole.focus();
    else if (errors.chef) setupChef.focus();
  }

  function validateSetupForm() {
    clearSetupErrors();
    const ecole = setupEcole.value.trim();
    const chef = setupChef.value.trim();
    const errors = {};

    if (!ecole) errors.ecole = 'Le nom de l\'école ou du daara est obligatoire.';
    else if (ecole.length > 120) errors.ecole = 'Le nom est trop long (120 caractères max).';

    if (!chef) errors.chef = 'Le nom du chef d\'établissement est obligatoire.';
    else if (chef.length > 120) errors.chef = 'Le nom est trop long (120 caractères max).';

    if (Object.keys(errors).length) {
      showSetupErrors(errors);
      return null;
    }
    return { ecole, chef };
  }

  function activateProfile(values, options = {}) {
    const { resetForm = false, focusForm = true } = options;

    profile = {
      ecole: values.ecole,
      chef: values.chef,
      commune: findCommune(values.ecole),
    };

    const saved = saveProfile(profile);
    applyProfileToUI();
    hideSetupScreen();

    if (resetForm) {
      resetStudentForm({ focus: focusForm });
    } else if (!localityInput.value.trim()) {
      localityInput.value = profile.commune || '';
    }

    return saved;
  }

  async function handleSetupSubmit(event) {
    event.preventDefault();
    if (declaringNoStudents) return;

    const values = validateSetupForm();
    if (!values) return;

    const oldSchool = profile ? profile.ecole : '';
    const schoolChanged = Boolean(oldSchool) && normalizeKey(oldSchool) !== normalizeKey(values.ecole);

    if (schoolChanged && hasStudentFormData()) {
      const confirmed = window.confirm('Changer d\'école va réinitialiser le formulaire en cours. Continuer ?');
      if (!confirmed) return;
    }

    const saved = activateProfile(values, { resetForm: !oldSchool || schoolChanged });

    showToast(
      saved
        ? 'Établissement enregistré.'
        : 'Établissement prêt pour cette session. Il faudra le ressaisir à la prochaine visite.',
      saved ? 'success' : 'error'
    );

    await loadStudents();
  }

  function setDeclaringNoStudents(value) {
    declaringNoStudents = value;
    setupSubmit.disabled = value;
    setupNoneBtn.disabled = value;
    setupCancel.disabled = value;
    setupNoneBtn.textContent = value ? 'Enregistrement…' : 'Aucun élève';
  }

  async function insertNoStudentDeclaration(values) {
    const payload = {
      prenom: null,
      nom: null,
      sexe: null,
      age: null,
      classe: null,
      ecole: values.ecole,
      ecole_cle: normalizeKey(values.ecole),
      localite: null,
      type_handicap: null,
      suivi_medical: null,
      contact_parental: null,
      observations: null,
      chef_etablissement: values.chef,
      aucun_eleve: true,
    };

    const { error } = await client.from('eleves').insert(payload);
    if (error) throw error;
  }

  async function handleSetupNoneClick() {
    if (declaringNoStudents) return;

    const values = validateSetupForm();
    if (!values) return;

    if (!client) {
      showToast('La base n\'est pas disponible. Rechargez la page.', 'error');
      return;
    }

    const oldSchool = profile ? profile.ecole : '';
    const schoolChanged = Boolean(oldSchool) && normalizeKey(oldSchool) !== normalizeKey(values.ecole);

    if (hasStudentFormData()) {
      const message = schoolChanged
        ? 'Changer d\'école et déclarer « Aucun élève » va réinitialiser le formulaire en cours. Continuer ?'
        : 'Déclarer « Aucun élève » va réinitialiser le formulaire en cours. Continuer ?';
      if (!window.confirm(message)) return;
    }

    setDeclaringNoStudents(true);

    try {
      await insertNoStudentDeclaration(values);
      const saved = activateProfile(values, { resetForm: true, focusForm: false });
      showToast(
        saved
          ? 'Aucun élève déclaré pour cette école.'
          : 'Aucun élève déclaré pour cette session. Le profil ne sera pas mémorisé.',
        saved ? 'success' : 'error'
      );
      await loadStudents();
    } catch (error) {
      const duplicate = error && (error.code === '23505' || /duplicate key/i.test(error.message || ''));
      if (duplicate) {
        const saved = activateProfile(values, { resetForm: true, focusForm: false });
        showToast(
          saved
            ? 'Cette école est déjà déclarée sans élève.'
            : 'Cette école est déjà déclarée sans élève. Le profil ne sera pas mémorisé.',
          saved ? 'success' : 'error'
        );
        await loadStudents();
      } else {
        console.error('Erreur lors de la déclaration « Aucun élève »', error);
        showToast(mapError(error), 'error');
      }
    } finally {
      setDeclaringNoStudents(false);
    }
  }

  function applyProfileToUI() {
    profileSchool.textContent = profile.ecole;
    profileChef.textContent = profile.chef;
    if (!localityInput.value.trim()) localityInput.value = profile.commune || '';
    listSubtitle.textContent = `Élèves de ${profile.ecole}.`;
  }

  function hasStudentFormData() {
    const textFields = [
      prenomInput,
      nomInput,
      ageInput,
      classeInput,
      localityInput,
      contactInput,
      observationsInput,
    ];
    return textFields.some((input) => input.value.trim() !== '')
      || Boolean(sexeSelect.value)
      || Boolean(handicapSelect.value)
      || Boolean(suiviSelect.value);
  }

  function resetStudentForm(options = {}) {
    const focus = options.focus !== false;
    studentForm.reset();
    localityInput.value = profile ? profile.commune || '' : '';
    clearAllFieldErrors();
    if (focus) prenomInput.focus();
  }

  function clearFieldError(key) {
    const item = fieldMap[key];
    if (!item) return;
    item.error.textContent = '';
    item.input.classList.remove('is-invalid');
    item.input.removeAttribute('aria-invalid');
  }

  function clearAllFieldErrors() {
    Object.keys(fieldMap).forEach(clearFieldError);
  }

  function showFieldErrors(errors) {
    Object.entries(errors).forEach(([key, message]) => {
      const item = fieldMap[key];
      if (!item) return;
      item.error.textContent = message;
      item.input.classList.add('is-invalid');
      item.input.setAttribute('aria-invalid', 'true');
    });

    const firstKey = FIELD_ORDER.find((key) => errors[key]);
    if (firstKey) {
      const item = fieldMap[firstKey];
      item.focus.focus();
      if (typeof item.focus.scrollIntoView === 'function') {
        item.focus.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }
  }

  function validateStudentForm() {
    clearAllFieldErrors();
    const data = {
      prenom: prenomInput.value.trim(),
      nom: nomInput.value.trim(),
      sexe: sexeSelect.value,
      age: ageInput.value.trim(),
      classe: classeInput.value.trim(),
      localite: localityInput.value.trim(),
      type_handicap: handicapSelect.value,
      suivi_medical: suiviSelect.value,
      contact_parental: contactInput.value.trim(),
      observations: observationsInput.value.trim(),
    };

    const errors = {};
    const age = Number(data.age);

    if (!data.prenom) errors.prenom = 'Le prénom est obligatoire.';
    else if (data.prenom.length > 80) errors.prenom = 'Le prénom est trop long (80 caractères max).';

    if (!data.nom) errors.nom = 'Le nom est obligatoire.';
    else if (data.nom.length > 80) errors.nom = 'Le nom est trop long (80 caractères max).';

    if (data.sexe !== 'F' && data.sexe !== 'M') errors.sexe = 'Choisissez F ou M.';

    if (!data.age) errors.age = 'L\'âge est obligatoire.';
    else if (!Number.isInteger(age) || age < 3 || age > 30) errors.age = 'Indiquez un âge entier entre 3 et 30 ans.';

    if (data.classe.length > 80) errors.classe = 'La classe est trop longue (80 caractères max).';
    if (data.localite.length > 120) errors.localite = 'La localité est trop longue (120 caractères max).';

    if (!HANDICAPS.includes(data.type_handicap)) errors.type_handicap = 'Choisissez le type de handicap.';
    if (!SUIVIS.includes(data.suivi_medical)) errors.suivi_medical = 'Choisissez le suivi médical.';

    if (data.contact_parental && !isValidPhone(data.contact_parental)) {
      errors.contact_parental = 'Indiquez un numéro valide (7 à 15 chiffres).';
    }

    if (data.observations.length > 1000) errors.observations = 'Les observations sont trop longues (1000 caractères max).';

    if (Object.keys(errors).length) {
      showFieldErrors(errors);
      return { valid: false };
    }

    return {
      valid: true,
      data: {
        ...data,
        age,
      },
    };
  }

  function isDuplicate(data) {
    const prenom = normalizeKey(data.prenom);
    const nom = normalizeKey(data.nom);
    return students.some((student) => (
      normalizeKey(student.prenom) === prenom && normalizeKey(student.nom) === nom
    ));
  }

  function setSubmitting(value) {
    submitBtn.disabled = value;
    submitBtn.textContent = value ? 'Enregistrement…' : 'Enregistrer l\'élève';
  }

  async function handleStudentSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    if (!profile) {
      showSetupScreen(false);
      return;
    }

    const result = validateStudentForm();
    if (!result.valid) return;

    const data = result.data;
    if (isDuplicate(data)) {
      const confirmed = window.confirm(`Un élève nommé ${data.prenom} ${data.nom} existe déjà dans cette école. Enregistrer quand même ?`);
      if (!confirmed) return;
    }

    submitting = true;
    setSubmitting(true);

    try {
      await insertStudent({
        prenom: data.prenom,
        nom: data.nom,
        sexe: data.sexe,
        age: data.age,
        classe: data.classe || null,
        ecole: profile.ecole,
        ecole_cle: normalizeKey(profile.ecole),
        localite: data.localite || null,
        type_handicap: data.type_handicap,
        suivi_medical: data.suivi_medical,
        contact_parental: data.contact_parental || null,
        observations: data.observations || null,
        chef_etablissement: profile.chef,
      });

      showToast('Élève enregistré avec succès.', 'success');
      resetStudentForm();
      await loadStudents();
    } catch (error) {
      console.error('Erreur lors de l\'enregistrement', error);
      showToast(mapError(error), 'error');
    } finally {
      submitting = false;
      setSubmitting(false);
    }
  }

  async function insertStudent(payload) {
    const { error } = await client.from('eleves').insert(payload);
    if (error) throw error;
  }

  async function loadStudents() {
    if (!client || !profile) return;

    const token = ++loadToken;
    const key = normalizeKey(profile.ecole);
    setListLoading(true);

    try {
      let from = 0;
      let all = [];

      while (true) {
        const { data, error } = await client
          .from('eleves')
          .select('*')
          .eq('ecole_cle', key)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (token !== loadToken) return;
        if (error) throw error;

        const rows = data || [];
        all = all.concat(rows);
        if (rows.length < PAGE_SIZE) break;

        from += PAGE_SIZE;
        if (from > 20000) break;
      }

      if (token !== loadToken) return;
      noStudentDeclaration = all.some((row) => row.aucun_eleve === true);
      students = all.filter((row) => row.aucun_eleve !== true);
      renderList();
    } catch (error) {
      if (token !== loadToken) return;
      console.error('Erreur lors du chargement des élèves', error);
      showListError(mapError(error));
    } finally {
      if (token === loadToken) setListLoading(false);
    }
  }

  function setListLoading(isLoading) {
    refreshBtn.disabled = isLoading;
    if (isLoading) {
      listStatus.className = 'list-status';
      listStatus.textContent = 'Chargement des élèves…';
      tableWrap.hidden = true;
      emptyState.hidden = true;
      toggleAllBtn.hidden = true;
    }
  }

  function showListError(message) {
    if (students.length > 0) {
      renderList();
      listStatus.className = 'list-status is-error';
      listStatus.textContent = `${message} Les données affichées peuvent être anciennes. `;
    } else {
      tableWrap.hidden = true;
      emptyState.hidden = true;
      toggleAllBtn.hidden = true;
      listStatus.className = 'list-status is-error';
      listStatus.textContent = `${message} `;
    }

    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn btn-ghost btn-sm';
    retry.textContent = 'Réessayer';
    retry.addEventListener('click', loadStudents);
    listStatus.appendChild(retry);
  }

  function renderList() {
    renderStats();
    renderRecap();
    listStatus.className = 'list-status';

    const query = normalizeKey(searchTerm);
    const filtered = query
      ? students.filter((student) => {
          const haystack = normalizeKey([
            student.prenom,
            student.nom,
            student.classe,
            student.type_handicap,
            student.suivi_medical,
            student.chef_etablissement,
            student.localite,
            student.observations,
            student.contact_parental,
          ].filter(Boolean).join(' '));
          return haystack.includes(query);
        })
      : students;

    const visible = query ? filtered : (showAll ? students : students.slice(0, 10));

    if (query) {
      listStatus.textContent = `${filtered.length} résultat${filtered.length > 1 ? 's' : ''} pour « ${searchTerm.trim()} »`;
    } else if (students.length === 0) {
      listStatus.textContent = noStudentDeclaration ? 'Aucun élève déclaré pour cette école.' : '';
    } else if (students.length <= 10) {
      listStatus.textContent = `${students.length} élève${students.length > 1 ? 's' : ''}`;
    } else if (showAll) {
      listStatus.textContent = `${students.length} élèves affichés`;
    } else {
      listStatus.textContent = `10 derniers sur ${students.length} élèves`;
    }

    if (visible.length === 0) {
      tableWrap.hidden = true;
      emptyState.hidden = false;

      if (students.length === 0) {
        if (noStudentDeclaration) {
          emptyTitle.textContent = 'Aucun élève déclaré pour cette école';
          emptyText.textContent = 'Cette école a été enregistrée avec la mention « Aucun élève ». Si vous devez finalement ajouter un élève, utilisez le formulaire ci-dessus.';
        } else {
          emptyTitle.textContent = 'Aucun élève enregistré pour cette école';
          emptyText.textContent = 'Ajoutez le premier élève avec le formulaire ci-dessus. Si des élèves existent déjà, vérifiez le nom de l\'école via « Modifier ».';
        }
        emptyAction.textContent = 'Ajouter un élève';
        emptyAction.dataset.action = 'focus-form';
        emptyAction.hidden = false;
      } else {
        emptyTitle.textContent = 'Aucun résultat';
        emptyText.textContent = `Aucun élève ne correspond à « ${searchTerm.trim()} ». Essayez un autre nom ou effacez la recherche.`;
        emptyAction.textContent = 'Effacer la recherche';
        emptyAction.dataset.action = 'clear-search';
        emptyAction.hidden = false;
      }
    } else {
      tableWrap.hidden = false;
      emptyState.hidden = true;
    }

    renderTable(visible);

    toggleAllBtn.hidden = Boolean(query) || students.length <= 10;
    toggleAllBtn.textContent = showAll
      ? 'Afficher les 10 derniers'
      : `Afficher tous les élèves (${students.length})`;
  }

  function renderTable(visible) {
    const positions = new Map(students.map((student, index) => [student.id, index + 1]));

    studentsBody.innerHTML = visible.map((student) => {
      const position = positions.get(student.id) || '—';
      const sexeLabel = student.sexe === 'F' ? 'F' : 'M';
      const sexeClass = student.sexe === 'F' ? 'badge-fille' : 'badge-garcon';
      const handicap = student.type_handicap || '—';
      const handicapClass = HANDICAPS.includes(handicap) ? `badge-${handicap.toLowerCase()}` : 'badge-autre';

      return `
        <tr>
          <td data-label="N°">${position}</td>
          <td data-label="Prénom">${escapeHtml(student.prenom)}</td>
          <td data-label="Nom">${escapeHtml(student.nom)}</td>
          <td data-label="Sexe"><span class="badge ${sexeClass}">${sexeLabel}</span></td>
          <td data-label="Âge">${escapeHtml(student.age)} ans</td>
          <td data-label="Type de handicap"><span class="badge ${handicapClass}">${escapeHtml(handicap)}</span></td>
        </tr>
      `;
    }).join('');
  }

  function renderStats() {
    const total = students.length;
    const filles = students.filter((student) => student.sexe === 'F').length;
    const garcons = students.filter((student) => student.sexe === 'M').length;

    statTotal.textContent = String(total);
    statFilles.textContent = String(filles);
    statGarcons.textContent = String(garcons);
  }

  function renderRecap() {
    const handicapCounts = new Map(HANDICAPS.map((handicap) => [handicap, 0]));
    const suiviCounts = new Map(SUIVIS.map((suivi) => [suivi, 0]));

    students.forEach((student) => {
      if (handicapCounts.has(student.type_handicap)) {
        handicapCounts.set(student.type_handicap, handicapCounts.get(student.type_handicap) + 1);
      }
      if (suiviCounts.has(student.suivi_medical)) {
        suiviCounts.set(student.suivi_medical, suiviCounts.get(student.suivi_medical) + 1);
      }
    });

    recapHandicap.innerHTML = HANDICAPS.map((handicap) => (
      `<li><span class="recap-label">${handicap}</span><strong>${handicapCounts.get(handicap)}</strong></li>`
    )).join('');

    recapSuivi.innerHTML = SUIVIS.map((suivi) => (
      `<li><span class="recap-label">${suivi}</span><strong>${suiviCounts.get(suivi)}</strong></li>`
    )).join('');
  }

  function handleSearch(event) {
    searchTerm = event.target.value;
    renderList();
  }

  function handleToggleAll() {
    showAll = !showAll;
    renderList();
  }

  function handleEmptyAction() {
    if (emptyAction.dataset.action === 'clear-search') {
      searchInput.value = '';
      searchTerm = '';
      renderList();
      searchInput.focus();
      return;
    }

    studentForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => prenomInput.focus(), 300);
  }

  function handleExportClick() {
    exportPassword.value = '';
    exportPasswordError.textContent = '';
    exportPassword.classList.remove('is-invalid');
    exportPassword.removeAttribute('aria-invalid');
    exportModal.hidden = false;
    document.body.classList.add('modal-open');
    window.setTimeout(() => exportPassword.focus(), 60);
  }

  function closeExportModal() {
    exportModal.hidden = true;
    document.body.classList.remove('modal-open');
    exportAllBtn.focus();
  }

  function handleExportSubmit(event) {
    event.preventDefault();
    const password = exportPassword.value.trim();

    if (password !== EXPORT_PASSWORD) {
      exportPasswordError.textContent = 'Mot de passe incorrect.';
      exportPassword.classList.add('is-invalid');
      exportPassword.setAttribute('aria-invalid', 'true');
      exportPassword.focus();
      exportPassword.select();
      return;
    }

    closeExportModal();
    exportAllData();
  }

  async function fetchAllRowsForExport() {
    let from = 0;
    let all = [];

    while (true) {
      const { data, error } = await client
        .from('eleves')
        .select('*')
        .order('ecole_cle', { ascending: true })
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);

      if (error) throw error;

      const rows = data || [];
      all = all.concat(rows);
      if (rows.length < PAGE_SIZE) break;

      from += PAGE_SIZE;
      if (from > 100000) break;
    }

    return all;
  }

  async function exportAllData() {
    if (!client) {
      showToast('La base n\'est pas disponible. Rechargez la page.', 'error');
      return;
    }

    try {
      const allRows = await fetchAllRowsForExport();
      if (!allRows.length) {
        showToast('Aucune donnée à exporter.', 'error');
        return;
      }

      const headers = [
        'N°',
        'Statut',
        'Prénom',
        'Nom',
        'Sexe',
        'Âge',
        'Classe ou Daara',
        'École ou Nom Daara',
        'Localité',
        'Type de handicap',
        'Ordonnances ou Consultation',
        'Contact parental',
        'Observations',
        'Chef d\'établissement',
        'Date d\'enregistrement',
      ];

      const rows = allRows.map((row, index) => [
        index + 1,
        row.aucun_eleve ? 'Aucun élève' : 'Élève',
        row.prenom || '',
        row.nom || '',
        row.sexe || '',
        row.age ?? '',
        row.classe || '',
        row.ecole || '',
        row.localite || '',
        row.type_handicap || '',
        row.suivi_medical || '',
        row.contact_parental || '',
        row.observations || '',
        row.chef_etablissement || '',
        formatDateTime(row.created_at),
      ]);

      const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const now = new Date();
      const datePart = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0'),
      ].join('-');

      link.href = url;
      link.download = `recensement-toutes-les-ecoles-${datePart}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Export Excel de toutes les écoles téléchargé.', 'success');
    } catch (error) {
      console.error('Erreur lors de l\'export global', error);
      showToast(mapError(error), 'error');
    }
  }

  function showToast(message, type = 'success') {
    window.clearTimeout(toastTimer);
    toast.hidden = false;
    toast.className = 'toast';
    void toast.offsetWidth;
    toast.classList.add(`toast-${type}`);
    toast.textContent = message;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, type === 'error' ? 6000 : 4000);
  }

  function mapError(error) {
    if (!error) return 'Une erreur inconnue est survenue.';
    const code = error.code || '';
    const message = error.message || '';
    const status = Number(error.status) || 0;

    if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(message)) {
      return 'Impossible de contacter la base. Vérifiez votre connexion Internet.';
    }
    if (status === 503 || /project.*paused|Service Unavailable/i.test(message)) {
      return 'Le projet Supabase est peut-être en pause. Ouvrez le tableau de bord Supabase pour le réactiver.';
    }
    if (/Invalid API key|No API key found|apikey|JWT/i.test(message)) {
      return 'La clé publique Supabase est invalide. Vérifiez le fichier js/config.js.';
    }
    if (code === '42P01' || code === 'PGRST205' || /relation .* does not exist|Could not find the table/i.test(message)) {
      return 'La table « eleves » n\'existe pas. Exécutez le fichier supabase/schema.sql dans Supabase.';
    }
    if (code === '42501' || /permission denied|row-level security/i.test(message)) {
      return 'La base refuse l\'opération. Vérifiez les règles de sécurité (RLS) dans Supabase.';
    }
    if (/eleves_age_check/.test(message)) return 'L\'âge doit être compris entre 3 et 30 ans.';
    if (/eleves_sexe_check/.test(message)) return 'Le sexe sélectionné n\'est pas valide.';
    if (/eleves_type_handicap_check/.test(message)) return 'Le type de handicap sélectionné n\'est pas valide.';
    if (/eleves_suivi_medical_check/.test(message)) return 'Le suivi médical sélectionné n\'est pas valide.';
    if (code === '23502' || /violates not-null constraint/i.test(message)) {
      return 'Un champ obligatoire est vide.';
    }
    if (code === '23514' || /violates check constraint/i.test(message)) {
      return 'Une valeur ne respecte pas les règles de la base. Vérifiez les champs.';
    }
    return 'Une erreur est survenue. Réessayez.';
  }

  function bindEvents() {
    setupForm.addEventListener('submit', handleSetupSubmit);
    setupNoneBtn.addEventListener('click', handleSetupNoneClick);
    setupCancel.addEventListener('click', hideSetupScreen);
    editProfileBtn.addEventListener('click', () => showSetupScreen(true));

    studentForm.addEventListener('submit', handleStudentSubmit);
    refreshBtn.addEventListener('click', loadStudents);
    exportAllBtn.addEventListener('click', handleExportClick);
    exportForm.addEventListener('submit', handleExportSubmit);
    exportCancel.addEventListener('click', closeExportModal);
    exportBackdrop.addEventListener('click', closeExportModal);
    exportPassword.addEventListener('input', () => {
      exportPasswordError.textContent = '';
      exportPassword.classList.remove('is-invalid');
      exportPassword.removeAttribute('aria-invalid');
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !exportModal.hidden) closeExportModal();
    });
    searchInput.addEventListener('input', handleSearch);
    toggleAllBtn.addEventListener('click', handleToggleAll);
    emptyAction.addEventListener('click', handleEmptyAction);

    setupEcole.addEventListener('input', () => clearSetupFieldError('ecole'));
    setupChef.addEventListener('input', () => clearSetupFieldError('chef'));

    studentForm.addEventListener('input', (event) => {
      const key = event.target.dataset.field;
      if (key) clearFieldError(key);
    });

    studentForm.addEventListener('change', (event) => {
      const key = event.target.dataset.field;
      if (key) clearFieldError(key);
    });
  }

  function init() {
    bindEvents();

    if (!initSupabase()) return;

    profile = loadProfile();
    if (!profile) {
      showSetupScreen(false);
      return;
    }

    applyProfileToUI();
    hideSetupScreen();
    loadStudents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
