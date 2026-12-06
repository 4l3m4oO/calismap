// --- STATE ---
let map;
let userLocation = null;
let markerMap = {};

let localLocations = [];
let cloudLocations = [];
let locations = [];
let onlineLocations = [];

let hiddenLocations = new Set(JSON.parse(localStorage.getItem('calismap_hidden') || '[]'));
let filterHiddenOnly = false;

let filterEquips = new Set();
let filterConditions = new Set();
let filterPrices = new Set();
let currentPhotosBase64 = [];
let currentLinks = [];
let currentDetailPhotos = [];
let currentFsIndex = 0;
let selectedLocationId = null;
let tempLocation = null;
let isSelectingLocation = false;
let tileLayer;
let mapTheme = localStorage.getItem('calismap_map_theme') || 'light';
let dbCountdownInterval = null;
let searchTimeout = null;
let searchTerm = '';
let filterFavOnly = false;
let currentRouteLayer = null;
let viewMode = 'list';
let autoRouteEnabled = true;
let isMapFitted = false;
let previousMapState = null;

let usdToBrlRate = parseFloat(localStorage.getItem('calismap_exchange_rate')) || null;

// --- FIREBASE STATE ---
let f_db = null;
let f_auth = null;
let f_currentUser = null;
let f_appId = 'calismap-default-id';
let unsubscribeCloud = null;

// Free, key-less OpenStreetMap raster tiles. CARTO basemaps now require an API key.
// OSM has no free dark basemap, so the "dark" map theme is produced with a CSS filter
// over these same tiles (see .map-dark .leaflet-tile in the stylesheet).
const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

