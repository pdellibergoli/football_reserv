import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import { Save, MapPin, CheckCircle2, ArrowLeft } from 'lucide-react';
import './CreateMatch.css';

const TYPE_SPOTS_MAP = {
  'Calcio a 5': 10,
  'Calcio a 7': 14,
  'Calcio a 8': 16,
  'Calcio a 11': 22,
};

export default function CreateMatch() {
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  const [savedFields, setSavedFields] = useState([]);
  const [selectedFieldId, setSelectedFieldId] = useState('');

  const [formData, setFormData] = useState({
    tipologia: 'Calcio a 5',
    data: new Date().toISOString().split('T')[0],
    ora: '19:00',
    luogo: '',
    indirizzo: '',
    citta: '',
    provincia: '',
    prezzo: '9',
    maxPartecipanti: 10,
    lat: '',
    lng: '',
  });

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setLoading(true);
        const fieldsData = await api.getFields();
        setSavedFields(fieldsData.fields || []);

        if (isEditMode) {
          const response = await api.getMatch(id);
          const m = response.match;
          if (m) {
            setFormData({
              tipologia: m.tipologia,
              data: m.data,
              ora: m.ora,
              luogo: m.luogo,
              indirizzo: m.indirizzo,
              citta: m.citta,
              provincia: m.provincia,
              prezzo: m.prezzo,
              maxPartecipanti: m.postiTotali,
              lat: m.lat,
              lng: m.lng,
            });
            setSearchQuery(m.indirizzo);
          }
        }
      } catch (err) {
        console.error('Errore caricamento:', err);
        setError('Errore nel caricamento dei dati.');
      } finally {
        setLoading(false);
      }
    };

    loadInitialData();
  }, [id, isEditMode]);

  const handleFieldSelect = (e) => {
    const fieldId = e.target.value;
    setSelectedFieldId(fieldId);
    if (!fieldId) return;

    const field = savedFields.find((f) => f.fieldId === fieldId);
    if (field) {
      setFormData((prev) => ({
        ...prev,
        luogo: field.nome,
        indirizzo: field.indirizzo,
        citta: field.citta,
        provincia: field.provincia,
        lat: field.lat,
        lng: field.lng,
      }));
      setSearchQuery(field.indirizzo);
      setSuggestions([]);
    }
  };

  const handleSaveCurrentField = async () => {
    if (!formData.lat || !formData.luogo.trim()) {
      showToast('Inserisci il nome del centro sportivo e seleziona un indirizzo dai suggerimenti.', 'error');
      return;
    }

    const isAlreadySaved = savedFields.some(
      (field) => field.indirizzo?.toLowerCase() === formData.indirizzo?.toLowerCase()
    );

    if (isAlreadySaved) {
      showToast('Questo campo sportivo è già presente nei preferiti.', 'info');
      return;
    }

    try {
      setLoading(true);
      await api.saveField({
        nome: formData.luogo.trim(),
        indirizzo: formData.indirizzo,
        citta: formData.citta,
        provincia: formData.provincia,
        lat: formData.lat,
        lng: formData.lng,
      });

      showToast('Campo salvato nei preferiti!', 'success');
      const fieldsData = await api.getFields();
      setSavedFields(fieldsData.fields || []);
    } catch (err) {
      console.error('Errore salvataggio campo:', err);
      showToast('Errore durante il salvataggio del campo.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (searchQuery.trim().length >= 3 && searchQuery !== formData.indirizzo) {
        performSearch(searchQuery);
      } else {
        setSuggestions([]);
        setIsSearching(false);
      }
    }, 550);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, formData.indirizzo]);

  const performSearch = async (query) => {
    if (query.length < 4) return;
    setIsSearching(true);
    try {
      const response = await fetch(
        `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&singleLine=${encodeURIComponent(
          query
        )}&maxLocations=5&outFields=Addr_type,City,PlaceName,Region&countryCode=ITA`
      );
      const data = await response.json();
      if (data.candidates) {
        const formatted = data.candidates.map((item) => ({
          display_name: item.address,
          lat: item.location.y,
          lng: item.location.x,
          city: item.attributes.City || '',
          province: item.attributes.Region || '',
        }));
        setSuggestions(formatted);
      }
    } catch (err) {
      console.error('Errore ricerca ArcGIS:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const selectSuggestion = (s) => {
    setFormData((prev) => ({
      ...prev,
      indirizzo: s.display_name,
      citta: s.city,
      provincia: s.province,
      lat: s.lat,
      lng: s.lng,
    }));
    setSearchQuery(s.display_name);
    setSuggestions([]);
    setSelectedFieldId('');
  };

  function handleChange(e) {
    const { name, value } = e.target;
    if (name === 'tipologia') {
      setFormData((prev) => ({
        ...prev,
        tipologia: value,
        maxPartecipanti: TYPE_SPOTS_MAP[value] || prev.maxPartecipanti,
      }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  const triggerNotifications = (type, emails, matchId, matchDetails) => {
    fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        emails,
        matchData: {
          matchId,
          tipologia: matchDetails.tipologia,
          citta: matchDetails.citta,
          luogo: matchDetails.luogo,
          data: matchDetails.data,
          ora: matchDetails.ora,
          prezzo: matchDetails.prezzo,
        },
      }),
    }).catch((err) => console.error('Errore invio notifiche:', err));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (!formData.lat) {
      setError('Seleziona un indirizzo valido dai suggerimenti per confermare la posizione sulla mappa.');
      return;
    }

    try {
      setLoading(true);
      setError('');

      if (isEditMode) {
        const response = await api.updateMatch(id, formData);
        if (response.success && response.emails?.length > 0) {
          triggerNotifications('update', response.emails, id, formData);
        }
        showToast('Partita aggiornata con successo!', 'success');
        navigate(`/match/${id}`);
      } else {
        const newMatchData = {
          ...formData,
          organizzatoreId: currentUser.uid,
          organizzatoreEmail: currentUser.email,
          stato: 'active',
          createdAt: new Date().toISOString(),
        };
        const response = await api.createMatch(newMatchData);
        if (response.success && response.emails?.length > 0) {
          triggerNotifications('new', response.emails, response.matchId, formData);
        }
        showToast('Partita creata! Notifiche inviate ai giocatori.', 'success');
        navigate('/');
      }
    } catch (err) {
      console.error('Errore salvataggio:', err);
      setError(`Errore durante ${isEditMode ? "l'aggiornamento" : 'la creazione'} della partita.`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="create-match">
      <button type="button" onClick={() => navigate(-1)} className="create-back-btn">
        <ArrowLeft size={18} />
        <span>Indietro</span>
      </button>

      <div className="create-match-card">
        <div className="create-match-header">
          <h1>{isEditMode ? 'Modifica Partita' : 'Crea Nuova Partita'}</h1>
          <p>
            {isEditMode
              ? 'Gli iscritti verranno avvisati automaticamente delle modifiche.'
              : 'Imposta campo, data e orario: tutti i giocatori riceveranno una notifica.'}
          </p>
        </div>

        {error && <div className="create-error-message">{error}</div>}

        <form onSubmit={handleSubmit} className="create-match-form">
          {savedFields.length > 0 && (
            <div className="form-group">
              <label htmlFor="saved-field">Campo salvato (rapido)</label>
              <select id="saved-field" value={selectedFieldId} onChange={handleFieldSelect}>
                <option value="">— Scegli dai campi salvati o inserisci sotto —</option>
                {savedFields.map((f) => (
                  <option key={f.fieldId} value={f.fieldId}>
                    {f.nome} ({f.citta})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="tipologia">Tipologia</label>
              <select id="tipologia" name="tipologia" value={formData.tipologia} onChange={handleChange}>
                <option value="Calcio a 5">Calcio a 5</option>
                <option value="Calcio a 7">Calcio a 7</option>
                <option value="Calcio a 8">Calcio a 8</option>
                <option value="Calcio a 11">Calcio a 11</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="maxPartecipanti">Posti Totali</label>
              <input
                id="maxPartecipanti"
                type="number"
                name="maxPartecipanti"
                min="2"
                max="30"
                value={formData.maxPartecipanti}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="data">Data</label>
              <input id="data" type="date" name="data" value={formData.data} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label htmlFor="ora">Orario</label>
              <input id="ora" type="time" name="ora" value={formData.ora} onChange={handleChange} required />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="luogo">Nome Centro Sportivo</label>
            <div className="input-with-action">
              <input
                id="luogo"
                type="text"
                name="luogo"
                placeholder="es. Green Park"
                value={formData.luogo}
                onChange={handleChange}
                required
              />
              <button
                type="button"
                className="btn-save-field"
                onClick={handleSaveCurrentField}
                title="Salva questo campo nei preferiti"
                disabled={loading}
              >
                <Save size={17} />
                <span>Salva campo</span>
              </button>
            </div>
          </div>

          <div className="form-group address-search-container">
            <label htmlFor="indirizzo">Indirizzo</label>
            <div className="input-with-loader">
              <input
                id="indirizzo"
                type="text"
                placeholder="Cerca via e città..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value !== formData.indirizzo) {
                    setFormData((prev) => ({ ...prev, lat: '', lng: '' }));
                  }
                }}
                autoComplete="off"
                required
              />
              {isSearching && <div className="loader-spinner-small" />}
            </div>

            {suggestions.length > 0 && (
              <ul className="suggestions-list">
                {suggestions.map((s, i) => (
                  <li key={i} onClick={() => selectSuggestion(s)}>
                    <MapPin size={15} />
                    <span>{s.display_name}</span>
                  </li>
                ))}
              </ul>
            )}

            {formData.lat && (
              <small className="address-confirmed-pill">
                <CheckCircle2 size={14} /> Indirizzo confermato
                {formData.citta ? ` · ${formData.citta}` : ''}
              </small>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="prezzo">Quota a persona (€)</label>
            <input
              id="prezzo"
              type="number"
              name="prezzo"
              value={formData.prezzo}
              onChange={handleChange}
              required
              min="0"
              step="0.5"
            />
          </div>

          <div className="create-form-actions">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
              Annulla
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Salvataggio...' : isEditMode ? 'Aggiorna Partita' : 'Pubblica Partita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}