import React, { useEffect, useMemo, useState } from 'react'
import { Card, CardHeader, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Loader2, RefreshCw, Search, MapPin, Calendar, Ruler, Layers, Home, Building2, Map, LogOut, Copy } from 'lucide-react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import proj4 from 'proj4'
import Login from '@/components/Login'

// Define EPSG:2154 (Lambert-93) projection
proj4.defs('EPSG:2154', '+proj=lcc +lat_1=49 +lat_2=44 +lat_0=46.5 +lon_0=3 +x_0=700000 +y_0=6600000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs +type=crs')

const ADEMEB_BASE = 'https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines'

function buildQuery(postalCodes: string, buildingType: string, maxDate?: string, minDate?: string) {
  const codes = postalCodes.split(/[ ,;]+/).map(c => c.trim()).filter(Boolean)
  const list = codes.length ? codes : ['42160']
  const type = (buildingType || 'maison').toLowerCase()
  const orClause = list.map(c => `(code_postal_ban:${c} OR code_postal_brut:${c})`).join(' OR ')
  let qs = `type_batiment:${type} AND (${orClause})`
  
  // Ajouter le filtre de date minimum si spécifié
  if (minDate) {
    qs += ` AND date_etablissement_dpe:[${minDate} TO *]`
  }
  
  // Ajouter le filtre de date maximum si spécifié
  if (maxDate) {
    qs += ` AND date_etablissement_dpe:[* TO ${maxDate}]`
  }
  
  const params = new URLSearchParams({ size: '500', sort: '-date_etablissement_dpe', qs })
  return `${ADEMEB_BASE}?${params.toString()}`
}

const ALL_LABELS = ['A','B','C','D','E','F','G'] as const

const etiquetteColors: Record<string,string> = {
  A: 'bg-emerald-500',
  B: 'bg-lime-500',
  C: 'bg-yellow-400',
  D: 'bg-amber-500',
  E: 'bg-orange-500',
  F: 'bg-rose-500',
  G: 'bg-red-600',
}

// Icône personnalisée pour les marqueurs
const customIcon = L.divIcon({
  html: `<div style="background-color: #3b82f6; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
  popupAnchor: [0, -8],
  className: ''
})

// Conversion Lambert-93 (EPSG:2154) vers WGS84 (EPSG:4326)
function convertLambertToWGS84(x: number, y: number): [number, number] {
  try {
    const [lon, lat] = proj4('EPSG:2154', 'EPSG:4326', [x, y])
    console.log(`Conversion: Lambert-93 (${x}, ${y}) → WGS84 (${lat}, ${lon})`)
    return [lat, lon] // OpenStreetMap attend [lat, lon]
  } catch (error) {
    console.error('Erreur de conversion de coordonnées:', error)
    return [0, 0]
  }
}

function Etiquette({ label, title }: { label?: string, title: string }) {
  const key = (label || '').toUpperCase()
  const color = etiquetteColors[key] || 'bg-slate-400'
  return (
    <div className="flex items-center gap-2" title={title}>
      <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white ${color}`}>
        {key || '?'}
      </span>
      <span className="text-xs text-muted-foreground uppercase tracking-wide">{title}</span>
    </div>
  )
}

function FieldRow({ icon: Icon, label, children, copyable = false }: { icon: any, label: string, children?: React.ReactNode, copyable?: boolean }) {
  const handleCopy = () => {
    if (typeof children === 'string') {
      navigator.clipboard.writeText(children)
    }
  }

  return (
    <div className="flex items-start gap-2">
      <Icon className="h-4 w-4 mt-0.5 text-muted-foreground" />
      <div className="grid grid-cols-[160px_1fr_auto] w-full gap-2 text-sm">
        <div className="text-muted-foreground">{label}</div>
        <div className="font-medium break-words">{children ?? '—'}</div>
        {copyable && typeof children === 'string' && (
          <Button
            variant="outline"
            onClick={handleCopy}
            className="h-6 px-2 py-1 text-xs"
            title="Copier l'adresse"
          >
            Copy
          </Button>
        )}
      </div>
    </div>
  )
}

function Segmented({ value, onChange }: { value: string, onChange: (v: string) => void }) {
  return (
    <div className="inline-flex rounded-2xl border bg-white p-1 text-sm shadow-sm">
      <button
        className={`flex items-center gap-1 rounded-xl px-3 py-1.5 ${value === 'maison' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
        onClick={() => onChange('maison')}
        type="button"
      >
        <Home className="h-4 w-4" /> Maison
      </button>
      <button
        className={`flex items-center gap-1 rounded-xl px-3 py-1.5 ${value === 'appartement' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
        onClick={() => onChange('appartement')}
        type="button"
      >
        <Building2 className="h-4 w-4" /> Appartement
      </button>
    </div>
  )
}

function LabelToggle({ label, active, onClick }: { label: string, active: boolean, onClick: () => void }) {
  const color = etiquetteColors[label] || 'bg-slate-400'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-2.5 py-1 text-xs font-bold text-white shadow-sm transition ${color} ${active ? 'opacity-100' : 'opacity-40 hover:opacity-60'}`}
      title={`Filtrer l'étiquette ${label}`}
    >
      {label}
    </button>
  )
}

function normalize(str = '') {
  return str.toString().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

export default function App() {
  const [user, setUser] = useState<{ email: string; name: string } | null>(null)
  const [postalCodes, setPostalCodes] = useState('42160')
  const [buildingType, setBuildingType] = useState('maison')
  const [selectedLabels, setSelectedLabels] = useState<Set<string>>(new Set(ALL_LABELS))
  const [selectedGesLabels, setSelectedGesLabels] = useState<Set<string>>(new Set(ALL_LABELS))
  const [communePrefix, setCommunePrefix] = useState('')
  const [minSurface, setMinSurface] = useState('')
  const [maxSurface, setMaxSurface] = useState('')
  const [minDate, setMinDate] = useState('')
  const [maxDate, setMaxDate] = useState(new Date().toISOString().split('T')[0])
  const [showMap, setShowMap] = useState(false)
  const [selectedDPE, setSelectedDPE] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [rows, setRows] = useState<any[]>([])
  const [lastUrl, setLastUrl] = useState('')

  // Vérifier si l'utilisateur est déjà connecté au chargement
  useEffect(() => {
    const savedUser = localStorage.getItem('dpe_user')
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser))
      } catch (error) {
        console.error('Erreur lors de la lecture de l\'utilisateur:', error)
        localStorage.removeItem('dpe_user')
      }
    }
  }, [])

  const handleLogin = (userData: { email: string; name: string }) => {
    setUser(userData)
  }

  const handleLogout = () => {
    setUser(null)
    localStorage.removeItem('dpe_user')
    setSelectedDPE(null)
  }

  const url = useMemo(() => buildQuery(postalCodes, buildingType, maxDate, minDate), [postalCodes, buildingType, maxDate, minDate])

  const filteredRows = useMemo(() => {
    const wanted = new Set(Array.from(selectedLabels).map(l => String(l).toUpperCase()))
    const wantedGes = new Set(Array.from(selectedGesLabels).map(l => String(l).toUpperCase()))
    const prefix = normalize(communePrefix.trim())
    const min = minSurface === '' ? -Infinity : Number(minSurface)
    const max = maxSurface === '' ? Infinity : Number(maxSurface)
    const maxDateFilter = maxDate ? new Date(maxDate) : new Date()

    return rows
      .filter(r => wanted.has((r.etiquette_dpe || '').toUpperCase()))
      .filter(r => wantedGes.has((r.etiquette_ges || '').toUpperCase()))
      .filter(r => {
        if (!prefix) return true
        const commune = normalize(r.nom_commune_ban || r.nom_commune || '')
        return commune.startsWith(prefix)
      })
      .filter(r => {
        const s = Number(r.surface_habitable_logement)
        if (Number.isNaN(s)) return false
        return s >= min && s <= max
      })
      .filter(r => {
        const dpeDate = r.date_etablissement_dpe ? new Date(r.date_etablissement_dpe) : null
        if (!dpeDate) return false
        return dpeDate <= maxDateFilter
      })
  }, [rows, selectedLabels, selectedGesLabels, communePrefix, minSurface, maxSurface, maxDate])

  // Calculer le centre de la carte basé sur les résultats filtrés
  const mapCenter: [number, number] = useMemo(() => {
    const rowsWithCoords = filteredRows.filter(r => 
      r.coordonnee_cartographique_x_ban && r.coordonnee_cartographique_y_ban
    )
    
    console.log(`Rows with coords: ${rowsWithCoords.length}`)
    console.log('Sample row with coords:', rowsWithCoords[0])
    
    if (rowsWithCoords.length === 0) return [46.5, 2.5] // Centre de France par défaut
    
    // Convertir toutes les coordonnées et calculer le centre
    const convertedCoords = rowsWithCoords.map(r => {
      const x = parseFloat(r.coordonnee_cartographique_x_ban)
      const y = parseFloat(r.coordonnee_cartographique_y_ban)
      return convertLambertToWGS84(x, y)
    }).filter(([lat, lon]) => lat !== 0 && lon !== 0) // Filtrer les conversions invalides
    
    console.log(`Valid converted coords: ${convertedCoords.length}`)
    
    if (convertedCoords.length === 0) return [46.5, 2.5]
    
    const sumLat = convertedCoords.reduce((sum, [lat]) => sum + lat, 0)
    const sumLon = convertedCoords.reduce((sum, [, lon]) => sum + lon, 0)
    
    const center = [sumLat / convertedCoords.length, sumLon / convertedCoords.length]
    console.log('Map center:', center)
    
    return center as [number, number]
  }, [filteredRows])

  useEffect(() => {
    if (user) {
      console.log('Chargement initial des données DPE...')
      fetchData(url)
    }
  }, [user]) // Se déclenche quand l'utilisateur se connecte

  useEffect(() => {
    fetchData(url)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function toggleLabel(label: string) {
    setSelectedLabels(prev => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label); else next.add(label)
      if (next.size === 0) return new Set(ALL_LABELS)
      return next
    })
  }

  function toggleGesLabel(label: string) {
    setSelectedGesLabels(prev => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label); else next.add(label)
      if (next.size === 0) return new Set(ALL_LABELS)
      return next
    })
  }

  async function fetchData(customUrl?: string) {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(customUrl || url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setRows(Array.isArray(data?.results) ? data.results : [])
      setLastUrl(customUrl || url)
    } catch (e: any) {
      setError(`Impossible de récupérer les données (${e.message}).`)
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) {
      console.log('Chargement initial des données DPE...')
      fetchData(url)
    }
  }, [user]) // Se déclenche quand l'utilisateur se connecte

  useEffect(() => {
    fetchData(url)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (user && (postalCodes || buildingType || maxDate || minDate)) {
      fetchData(url)
    }
  }, [postalCodes, buildingType, maxDate, minDate, user])

  // Si l'utilisateur n'est pas connecté, afficher la page de connexion
  if (!user) {
    console.log('Affichage page de connexion')
    return <Login onLogin={handleLogin} />
  }

  console.log('Utilisateur connecté:', user)
  console.log('Rendu de l\'application principale')

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-slate-50 to-white p-6">
      <div className="mx-auto max-w-7xl">
        {loading && (
          <div className="fixed inset-0 bg-white/50 flex items-center justify-center z-50">
            <div className="flex items-center gap-2 bg-white p-4 rounded-lg shadow-lg">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Chargement des données...</span>
            </div>
          </div>
        )}
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">DPE VISUALISER</h1>
            <p className="text-sm text-muted-foreground">Bienvenue, {user.name}</p>
          </div>
          <div className="flex w-full max-w-4xl items-center gap-2">
            {/* Filtre date maximum */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Date max DPE :</span>
              <Input
                type="date"
                value={maxDate}
                onChange={(e) => setMaxDate(e.target.value)}
                className="w-40"
              />
            </div>
            <Segmented value={buildingType} onChange={setBuildingType} />
            <div className="flex-1 relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Codes postaux (ex: 42160, 42450, 42000)"
                value={postalCodes}
                onChange={(e) => setPostalCodes(e.target.value)}
                className="pl-8"
              />
            </div>
            <Button onClick={() => fetchData(url)} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Afficher'}
            </Button>
            <Button variant="outline" onClick={() => fetchData(lastUrl || url)} title="Rafraîchir" disabled={loading}>
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button 
              variant={showMap ? "default" : "outline"} 
              onClick={() => setShowMap(!showMap)} 
              title="Afficher/Masquer la carte"
              disabled={loading}
            >
              <Map className="h-4 w-4" />
            </Button>
            <Button 
              variant="outline" 
              onClick={handleLogout} 
              title="Se déconnecter"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Filtres */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          {/* Étiquettes DPE */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground mr-1">Étiquettes DPE :</span>
            {ALL_LABELS.map(L => (
              <LabelToggle key={`dpe-${L}`} label={L} active={selectedLabels.has(L)} onClick={() => toggleLabel(L)} />
            ))}
            <Button variant="outline" className="ml-2" onClick={() => setSelectedLabels(new Set(ALL_LABELS))}>Tout</Button>
          </div>

          {/* Étiquettes GES */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground mr-1">Étiquettes GES :</span>
            {ALL_LABELS.map(L => (
              <LabelToggle key={`ges-${L}`} label={L} active={selectedGesLabels.has(L)} onClick={() => toggleGesLabel(L)} />
            ))}
            <Button variant="outline" className="ml-2" onClick={() => setSelectedGesLabels(new Set(ALL_LABELS))}>Tout</Button>
          </div>

          {/* Filtre commune (commence par) */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Commune (commence par) :</span>
            <Input
              placeholder="Ex: su (pour Sury...)"
              value={communePrefix}
              onChange={(e) => setCommunePrefix(e.target.value)}
              className="w-56"
            />
          </div>

          {/* Filtre surface min/max */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Surface (m²) :</span>
            <Input
              type="number" inputMode="numeric" placeholder="Min"
              value={minSurface} onChange={(e) => setMinSurface(e.target.value)} className="w-24"
            />
            <span className="text-slate-400">—</span>
            <Input
              type="number" inputMode="numeric" placeholder="Max"
              value={maxSurface} onChange={(e) => setMaxSurface(e.target.value)} className="w-24"
            />
          </div>

          {/* Filtre date minimum */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Date min DPE :</span>
            <Input
              type="date"
              value={minDate}
              onChange={(e) => setMinDate(e.target.value)}
              className="w-40"
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
            <Button 
              variant="outline" 
              className="ml-2 h-6 w-6 p-0 text-xs"
              onClick={() => setError('')}
            >
              ✕
            </Button>
          </div>
        )}

        {!loading && filteredRows.length === 0 && !error && (
          <div className="rounded-2xl border bg-white p-8 text-center text-sm text-muted-foreground">
            <p className="mb-2">Aucun résultat trouvé.</p>
            <p className="text-xs">Essayez de modifier les filtres ou les codes postaux.</p>
          </div>
        )}

        {!loading && filteredRows.length > 0 && !error && (
          <>
            {/* Carte */}
            {showMap && (
              <div className="mb-6 rounded-2xl border bg-white overflow-hidden shadow-sm">
                <div className="h-96">
                  {filteredRows.length > 0 ? (
                    <MapContainer 
                      center={mapCenter} 
                      zoom={10} 
                      style={{ height: '100%', width: '100%' }}
                    >
                      <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      {filteredRows.map((r: any) => {
                        const x = parseFloat(r.coordonnee_cartographique_x_ban)
                        const y = parseFloat(r.coordonnee_cartographique_y_ban)
                        
                        console.log(`Processing row ${r._id}: x=${x}, y=${y}`)
                        
                        if (isNaN(x) || isNaN(y)) {
                          console.log(`Invalid coords for row ${r._id}`)
                          return null
                        }
                        
                        const [lat, lng] = convertLambertToWGS84(x, y)
                        
                        if (lat === 0 && lng === 0) {
                          console.log(`Conversion failed for row ${r._id}`)
                          return null // Conversion invalide
                        }
                        
                        console.log(`Adding marker for row ${r._id} at [${lat}, ${lng}]`)
                      
                      return (
                        <Marker 
                          key={r._id} 
                          position={[lat, lng]} 
                          icon={customIcon}
                          eventHandlers={{
                            click: () => {
                              console.log(`Marker clicked: ${r._id}`)
                              setSelectedDPE(r)
                            }
                          }}
                        >
                          <Popup>
                            <div className="text-sm">
                              <div className="font-bold mb-1">{r.numero_dpe || '—'}</div>
                              <div className="mb-2">{r.adresse_ban || '—'}</div>
                              <div className="flex gap-2 mb-2">
                                <Etiquette label={r.etiquette_dpe} title="DPE" />
                                <Etiquette label={r.etiquette_ges} title="GES" />
                              </div>
                              <div className="text-xs text-muted-foreground">
                                Surface: {r.surface_habitable_logement} m²
                              </div>
                              <div className="text-xs text-muted-foreground mt-1">
                                Coords: {lat.toFixed(6)}, {lng.toFixed(6)}
                              </div>
                              <button 
                                className="mt-2 px-2 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600"
                                onClick={() => setSelectedDPE(r)}
                              >
                                Voir les détails
                              </button>
                            </div>
                          </Popup>
                        </Marker>
                      )
                    })}
                    </MapContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                      Aucune donnée à afficher sur la carte
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* DPE sélectionné */}
            {selectedDPE && (
              <div className="mb-6 rounded-2xl border bg-white shadow-sm">
                <div className="p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">DPE Sélectionné</h3>
                    <Button 
                      variant="outline" 
                      onClick={() => setSelectedDPE(null)}
                      className="h-8 w-8 p-0"
                    >
                      ✕
                    </Button>
                  </div>
                  <Card className="overflow-hidden">
                    <CardHeader className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Badge className="font-mono text-xs" variant="secondary">
                          {selectedDPE.numero_dpe || '—'}
                        </Badge>
                        <div className="flex items-center gap-3">
                          <Etiquette label={selectedDPE.etiquette_dpe} title="Étiquette DPE" />
                          <Etiquette label={selectedDPE.etiquette_ges} title="Étiquette GES" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>
                          {selectedDPE.date_etablissement_dpe ? 
                            new Date(selectedDPE.date_etablissement_dpe).toLocaleDateString() : '—'
                          }
                        </span>
                      </div>
                    </CardHeader>
                    <Separator />
                    <CardContent className="p-4 space-y-3">
                      <FieldRow icon={MapPin} label="Adresse" copyable>
                        {selectedDPE.adresse_ban}
                      </FieldRow>
                      <FieldRow icon={Calendar} label="Année construction">
                        {selectedDPE.annee_construction}
                      </FieldRow>
                      <FieldRow icon={Layers} label="Période construction">
                        {selectedDPE.periode_construction}
                      </FieldRow>
                      <FieldRow icon={Layers} label="Nombre de niveau">
                        {selectedDPE.nombre_niveau_logement}
                      </FieldRow>
                      <FieldRow icon={Ruler} label="Surface habitable">
                        {selectedDPE.surface_habitable_logement}
                      </FieldRow>
                      {selectedDPE.coordonnee_cartographique_x_ban && selectedDPE.coordonnee_cartographique_y_ban && (
                        <FieldRow icon={MapPin} label="Coordonnées">
                          <div className="text-xs">
                            X: {selectedDPE.coordonnee_cartographique_x_ban}<br/>
                            Y: {selectedDPE.coordonnee_cartographique_y_ban}
                          </div>
                        </FieldRow>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {/* Liste des résultats */}
            <ScrollArea className="h-[70vh] rounded-2xl border bg-white p-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredRows.map((r: any) => (
                  <Card key={r._id} className="overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Badge className="font-mono text-xs" variant="secondary">{r.numero_dpe || '—'}</Badge>
                        <div className="flex items-center gap-3">
                          <Etiquette label={r.etiquette_dpe} title="Étiquette DPE" />
                          <Etiquette label={r.etiquette_ges} title="Étiquette GES" />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>{r.date_etablissement_dpe ? new Date(r.date_etablissement_dpe).toLocaleDateString() : '—'}</span>
                      </div>
                    </CardHeader>
                    <Separator />
                    <CardContent className="p-4 space-y-3">
                      <FieldRow icon={MapPin} label="Adresse" copyable>{r.adresse_ban}</FieldRow>
                      <FieldRow icon={Calendar} label="Année construction">{r.annee_construction}</FieldRow>
                      <FieldRow icon={Layers} label="Période construction">{r.periode_construction}</FieldRow>
                      <FieldRow icon={Layers} label="Nombre de niveau">{r.nombre_niveau_logement}</FieldRow>
                      <FieldRow icon={Ruler} label="Surface habitable">{r.surface_habitable_logement}</FieldRow>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </>
        )}

        <footer className="mt-6 text-xs text-muted-foreground">
          Données: ADEME – dpe03existant • Affiche uniquement les champs demandés (hors doublons d'en-tête).
        </footer>
      </div>
    </div>
  )
}
