// Dark mode theme handler
class ThemeManager {
  constructor() {
    this.theme = this.getStoredTheme() || this.getPreferredTheme();
    this.init();
  }
  
  init() {
    // Apply theme immediately to prevent flash
    this.applyTheme(this.theme);
    
    // Setup toggle button after DOM is loaded
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setupToggle());
    } else {
      this.setupToggle();
    }
  }
  
  getStoredTheme() {
    return localStorage.getItem('theme');
  }
  
  getPreferredTheme() {
    // Check user's system preference
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  
  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    this.theme = theme;
    localStorage.setItem('theme', theme);
    this.updateToggleButton();
  }
  
  toggleTheme() {
    const newTheme = this.theme === 'light' ? 'dark' : 'light';
    this.applyTheme(newTheme);
  }
  
  updateToggleButton() {
    const icon = document.getElementById('theme-icon');
    const label = document.getElementById('theme-label');
    
    if (icon && label) {
      if (this.theme === 'dark') {
        icon.textContent = '☀️';
        label.textContent = 'Light';
      } else {
        icon.textContent = '🌙';
        label.textContent = 'Dark';
      }
    }
  }
  
  setupToggle() {
    const toggleButton = document.getElementById('theme-toggle');
    if (toggleButton) {
      toggleButton.addEventListener('click', () => this.toggleTheme());
      this.updateToggleButton();
    }
  }
}

// Initialize theme manager immediately
window.themeManager = new ThemeManager();

// Map and event handlers only - events are server-rendered
class FoodTruckApp {
  constructor() {
    this.map = null;
    this.markers = [];
    this.infoWindows = [];
    this.events = [];
    
    // Favorite trucks
    this.favoriteTrucks = new Map();
    this.favoriteStorageKey = 'favoriteTrucks';
    this.favoriteEmoji = '🚚';
    
    // Pittsburgh coordinates and distance filter
    this.pittsburghLat = 40.4406;
    this.pittsburghLng = -79.9959;
    this.maxDistanceMiles = 100;
    
    // Weather integration
    this.weatherService = null;
    this.weatherData = new Map();
    this.weatherOverlay = null;
    this.weatherEnabled = false;
    this.weatherLoading = false;
    
    // User location tracking
    this.userLocation = null;
    this.userMarker = null;
    this.userLocationLabel = null;
    this.nearbyRadius = 5; // miles
    this.autocomplete = null;
    this.activeHighlightTimer = null;
    this.activeHighlightCard = null;
    this.markersByTruckId = new Map();
    
    this.init();
  }
  
  async init() {
    try {
      this.initializeMap();
      this.getEventsFromPage();
      this.initializeFavorites();
      this.setupEventHandlers();
      this.addEventMarkers();
      this.initializeWeather();
      this.initializeAddressSearch();
    } catch (error) {
      console.error('Failed to initialize app:', error);
    }
  }
  
  initializeWeather() {
    // Initialize weather service if API key is available
    if (window.openWeatherMapApiKey && window.WeatherService) {
      this.weatherService = new WeatherService(window.openWeatherMapApiKey);
      console.log('✅ Weather service initialized');
      
      // Setup weather toggle button
      this.setupWeatherToggle();
    } else {
      console.warn('⚠️ Weather service not available (missing API key or WeatherService class)');
    }
  }
  
  setupWeatherToggle() {
    const toggleBtn = document.getElementById('weather-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => this.toggleWeather());
    }
  }
  
  async toggleWeather() {
    this.weatherEnabled = !this.weatherEnabled;
    const toggleBtn = document.getElementById('weather-toggle');
    const weatherLegend = document.getElementById('weather-legend');
    const weatherSummary = document.getElementById('weather-summary');
    
    if (this.weatherEnabled) {
      // Enable weather
      toggleBtn?.classList.add('active');
      if (weatherLegend) weatherLegend.classList.add('visible');
      
      await this.loadWeatherData();
      this.showWeatherOverlay();
      this.updateMarkersWithWeather();
      this.showWeatherSummary();
    } else {
      // Disable weather
      toggleBtn?.classList.remove('active');
      if (weatherLegend) weatherLegend.classList.remove('visible');
      if (weatherSummary) weatherSummary.classList.remove('visible');
      
      this.hideWeatherOverlay();
      this.updateMarkersWithWeather();
    }
  }
  
  async loadWeatherData() {
    if (!this.weatherService || this.weatherLoading) return;
    
    this.weatherLoading = true;
    const toggleBtn = document.getElementById('weather-toggle');
    if (toggleBtn) {
      toggleBtn.innerHTML = '<span class="weather-toggle__spinner">🔄</span><span>Loading...</span>';
    }
    
    try {
      // Get unique locations from events
      const locations = this.events
        .filter(event => event.lat && event.lng)
        .map(event => ({ lat: event.lat, lng: event.lng }));
      
      // Fetch weather for all locations
      const weatherMap = await this.weatherService.getWeatherForLocations(locations);
      
      // Store weather data
      this.weatherData = weatherMap;
      
      console.log(`✅ Loaded weather for ${weatherMap.size} locations`);
    } catch (error) {
      console.error('Failed to load weather data:', error);
    } finally {
      this.weatherLoading = false;
      this.updateWeatherToggleButton();
    }
  }
  
  updateWeatherToggleButton() {
    const toggleBtn = document.getElementById('weather-toggle');
    if (!toggleBtn) return;
    
    if (this.weatherEnabled) {
      toggleBtn.innerHTML = '<span class="weather-toggle__icon">🌤️</span><span>Weather</span>';
    } else {
      toggleBtn.innerHTML = '<span class="weather-toggle__icon">🌡️</span><span>Weather</span>';
    }
  }
  
  showWeatherOverlay() {
    if (!this.map || !this.weatherService) return;
    
    // Create weather tile overlay if it doesn't exist
    if (!this.weatherOverlay) {
      this.weatherOverlay = this.weatherService.createWeatherTileLayer('precipitation_new', {
        opacity: 0.5
      });
    }
    
    // Add overlay to map
    this.map.overlayMapTypes.push(this.weatherOverlay);
  }
  
  hideWeatherOverlay() {
    if (!this.map) return;
    
    // Remove weather overlay from map
    if (this.weatherOverlay) {
      const index = this.map.overlayMapTypes.getArray().indexOf(this.weatherOverlay);
      if (index !== -1) {
        this.map.overlayMapTypes.removeAt(index);
      }
    }
  }
  
  updateMarkersWithWeather() {
    if (!this.weatherEnabled || !this.weatherData || this.weatherData.size === 0) {
      // Remove weather labels from markers
      this.markers.forEach(marker => {
        if (marker.weatherLabel) {
          marker.weatherLabel.setMap(null);
          marker.weatherLabel = null;
        }
      });
      return;
    }
    
    // Add weather labels to markers
    this.markers.forEach(marker => {
      if (marker.eventData) {
        const weather = this.getWeatherForLocation(marker.eventData.lat, marker.eventData.lng);
        if (weather && !weather.error) {
          this.addWeatherLabelToMarker(marker, weather);
        }
      }
    });
  }
  
  addWeatherLabelToMarker(marker, weather) {
    // Remove existing label if any
    if (marker.weatherLabel) {
      marker.weatherLabel.setMap(null);
    }
    
    // Create custom overlay for weather badge
    const WeatherLabel = class extends google.maps.OverlayView {
      constructor(position, emoji, temp) {
        super();
        this.position = position;
        this.emoji = emoji;
        this.temp = temp;
        this.div = null;
      }
      
      onAdd() {
        const div = document.createElement('div');
        div.className = 'weather-marker-label';
        div.innerHTML = `
          <div class="weather-marker-badge">
            <span class="weather-marker-emoji">${this.emoji}</span>
            <span class="weather-marker-temp">${this.temp}°</span>
          </div>
        `;
        
        this.div = div;
        const panes = this.getPanes();
        panes.overlayLayer.appendChild(div);
      }
      
      draw() {
        const overlayProjection = this.getProjection();
        const position = overlayProjection.fromLatLngToDivPixel(this.position);
        
        if (this.div) {
          this.div.style.left = (position.x - 20) + 'px';
          this.div.style.top = (position.y - 50) + 'px';
        }
      }
      
      onRemove() {
        if (this.div) {
          this.div.parentNode.removeChild(this.div);
          this.div = null;
        }
      }
    };
    
    const label = new WeatherLabel(
      marker.getPosition(),
      weather.emoji,
      weather.temp
    );
    
    label.setMap(this.map);
    marker.weatherLabel = label;
  }
  
  showWeatherSummary() {
    const weatherSummary = document.getElementById('weather-summary');
    if (!weatherSummary || this.weatherData.size === 0) return;
    
    // Get a representative weather sample (first location)
    const firstWeather = Array.from(this.weatherData.values())[0];
    if (!firstWeather || firstWeather.error) return;
    
    weatherSummary.innerHTML = `
      <div class="weather-summary-content">
        <div class="weather-summary-icon">${firstWeather.emoji}</div>
        <div class="weather-summary-details">
          <div class="weather-summary-temp">${firstWeather.temp}°F</div>
          <div class="weather-summary-condition">${firstWeather.description}</div>
        </div>
      </div>
      <div class="weather-summary-note">Current conditions in Pittsburgh area</div>
    `;
    
    weatherSummary.classList.add('visible');
  }
  
  getWeatherForLocation(lat, lng) {
    if (!this.weatherData || this.weatherData.size === 0) return null;
    
    // Round coordinates to match cached keys
    const roundedLat = Math.round(lat * 100) / 100;
    const roundedLng = Math.round(lng * 100) / 100;
    const key = `${roundedLat},${roundedLng}`;
    
    return this.weatherData.get(key);
  }
  
  // Address Search Methods
  initializeAddressSearch() {
    if (typeof google === 'undefined' || !google.maps.places) {
      console.warn('Google Places API not loaded');
      return;
    }
    
    const addressInput = document.getElementById('address-input');
    const clearButton = document.getElementById('clear-address');
    const distanceInput = document.getElementById('distance-input');
    
    if (!addressInput) return;
    
    // Initialize Google Places Autocomplete
    this.autocomplete = new google.maps.places.Autocomplete(addressInput, {
      types: ['address'],
      componentRestrictions: { country: 'us' },
      fields: ['formatted_address', 'geometry', 'name']
    });
    
    // Handle place selection
    this.autocomplete.addListener('place_changed', () => {
      const place = this.autocomplete.getPlace();
      
      if (!place.geometry || !place.geometry.location) {
        console.error('No location details available for this address');
        return;
      }
      
      this.handleAddressSelect(place);
    });
    
    // Clear button handler
    if (clearButton) {
      clearButton.addEventListener('click', () => {
        this.clearUserLocation();
        addressInput.value = '';
        clearButton.style.display = 'none';
      });
    }
    
    // Show clear button when typing
    addressInput.addEventListener('input', (e) => {
      if (clearButton) {
        clearButton.style.display = e.target.value ? 'block' : 'none';
      }
    });
    
    // Distance input change handler
    if (distanceInput) {
      distanceInput.addEventListener('change', () => {
        const newRadius = parseFloat(distanceInput.value);
        
        // Validate input
        if (isNaN(newRadius) || newRadius < 1) {
          distanceInput.value = 1;
          this.nearbyRadius = 1;
        } else if (newRadius > 50) {
          distanceInput.value = 50;
          this.nearbyRadius = 50;
        } else {
          this.nearbyRadius = newRadius;
        }
        
        // Re-filter if user location is already set
        if (this.userLocation) {
          console.log(`📏 Distance changed to ${this.nearbyRadius} miles`);
          this.updateCircleRadius();
          this.filterNearbyTrucks();
        }
      });
      
      // Also handle live input for immediate updates
      distanceInput.addEventListener('input', () => {
        const newRadius = parseFloat(distanceInput.value);
        
        if (!isNaN(newRadius) && newRadius >= 1 && newRadius <= 50 && this.userLocation) {
          this.nearbyRadius = newRadius;
          this.updateCircleRadius();
        }
      });
    }
    
    console.log('✅ Address search initialized');
  }
  
  getSearchRadius() {
    const distanceInput = document.getElementById('distance-input');
    if (distanceInput) {
      const value = parseFloat(distanceInput.value);
      if (!isNaN(value) && value >= 1 && value <= 50) {
        return value;
      }
    }
    return 5; // Default fallback
  }
  
  handleAddressSelect(place) {
    const location = place.geometry.location;
    const lat = location.lat();
    const lng = location.lng();
    
    // Update nearbyRadius from input before setting location
    this.nearbyRadius = this.getSearchRadius();
    
    console.log(`📍 User location: ${place.formatted_address} (${lat}, ${lng})`);
    
    this.setUserLocation(lat, lng, place.formatted_address || place.name);
    this.filterNearbyTrucks();
  }
  
  setUserLocation(lat, lng, address) {
    // Remove existing user marker and label if any
    this.clearUserLocation();
    
    this.userLocation = { lat, lng, address };
    
    // Create custom user marker
    const userMarker = new google.maps.Marker({
      position: { lat, lng },
      map: this.map,
      title: 'Your Location',
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 12,
        fillColor: '#FF6B6B',
        fillOpacity: 1,
        strokeColor: '#FFFFFF',
        strokeWeight: 3
      },
      zIndex: 1000
    });
    
    this.userMarker = userMarker;
    
    // Add label for user marker
    const UserLocationLabel = class extends google.maps.OverlayView {
      constructor(position, text) {
        super();
        this.position = position;
        this.text = text;
        this.div = null;
      }
      
      onAdd() {
        const div = document.createElement('div');
        div.className = 'user-marker-label';
        div.innerHTML = `<div class="user-marker-badge">${this.text}</div>`;
        
        this.div = div;
        const panes = this.getPanes();
        panes.overlayLayer.appendChild(div);
      }
      
      draw() {
        const overlayProjection = this.getProjection();
        const position = overlayProjection.fromLatLngToDivPixel(this.position);
        
        if (this.div) {
          this.div.style.left = (position.x - 35) + 'px';
          this.div.style.top = (position.y - 40) + 'px';
        }
      }
      
      onRemove() {
        if (this.div) {
          this.div.parentNode.removeChild(this.div);
          this.div = null;
        }
      }
    };
    
    const label = new UserLocationLabel(
      new google.maps.LatLng(lat, lng),
      'Your Location'
    );
    
    label.setMap(this.map);
    this.userLocationLabel = label;
    
    // Draw circle around user location as visual reference (actual filtering uses driving distance)
    const circle = new google.maps.Circle({
      strokeColor: '#FF6B6B',
      strokeOpacity: 0.4,
      strokeWeight: 2,
      fillColor: '#FF6B6B',
      fillOpacity: 0.1,
      map: this.map,
      center: { lat, lng },
      radius: this.nearbyRadius * 1609.34 // Convert miles to meters (approximate reference)
    });
    
    this.userLocationCircle = circle;
    
    // Create info window for user marker
    const infoWindow = new google.maps.InfoWindow({
      content: `
        <div class="map-info">
          <h3 class="map-info__title">Your Location</h3>
          <p class="map-info__address">${address}</p>
          <p style="font-size: 0.85rem; color: var(--text-light); margin-top: 0.5rem;">
            🚗 Showing trucks within ${this.nearbyRadius} miles driving distance
          </p>
        </div>
      `
    });
    
    userMarker.addListener('click', () => {
      this.closeAllInfoWindows();
      infoWindow.open(this.map, userMarker);
    });
    
    // Center map on user location with appropriate zoom
    this.map.setCenter({ lat, lng });
    this.map.setZoom(13);
  }
  
  updateCircleRadius() {
    if (!this.userLocationCircle || !this.userLocation) return;
    
    // Update the circle radius
    this.userLocationCircle.setRadius(this.nearbyRadius * 1609.34); // Convert miles to meters
    
    console.log(`🔄 Circle radius updated to ${this.nearbyRadius} miles`);
  }
  
  clearUserLocation() {
    // Remove user marker
    if (this.userMarker) {
      this.userMarker.setMap(null);
      this.userMarker = null;
    }
    
    // Remove user location label
    if (this.userLocationLabel) {
      this.userLocationLabel.setMap(null);
      this.userLocationLabel = null;
    }
    
    // Remove radius circle
    if (this.userLocationCircle) {
      this.userLocationCircle.setMap(null);
      this.userLocationCircle = null;
    }
    
    // Reset user location
    this.userLocation = null;
    
    // Reset all markers to default state
    this.resetMarkerHighlights();
    
    // Remove distance badges from event cards
    this.updateEventCardsWithDistance();
    
    console.log('🗑️ User location cleared');
  }
  
  async filterNearbyTrucks() {
    if (!this.userLocation) return;
    
    console.log('🚗 Calculating driving distances...');
    
    // Get all marker destinations
    const destinations = this.markers.map(marker => {
      const pos = marker.getPosition();
      return new google.maps.LatLng(pos.lat(), pos.lng());
    });
    
    // Use Distance Matrix API with batching (max 25 destinations per request for free tier)
    const service = new google.maps.DistanceMatrixService();
    const origin = new google.maps.LatLng(this.userLocation.lat, this.userLocation.lng);
    const batchSize = 25;
    
    try {
      // Split destinations into batches
      const batches = [];
      for (let i = 0; i < destinations.length; i += batchSize) {
        batches.push(destinations.slice(i, i + batchSize));
      }
      
      // Process all batches
      const allElements = [];
      for (const batch of batches) {
        const response = await new Promise((resolve, reject) => {
          service.getDistanceMatrix(
            {
              origins: [origin],
              destinations: batch,
              travelMode: google.maps.TravelMode.DRIVING,
              unitSystem: google.maps.UnitSystem.IMPERIAL,
            },
            (response, status) => {
              if (status === 'OK') {
                resolve(response);
              } else {
                reject(new Error(`Distance Matrix API error: ${status}`));
              }
            }
          );
        });
        
        allElements.push(...response.rows[0].elements);
      }
      
      // Create a mock response object with combined results
      const response = {
        rows: [{
          elements: allElements
        }]
      };
      
      let nearbyCount = 0;
      
      // Process results for each marker
      response.rows[0].elements.forEach((element, index) => {
        const marker = this.markers[index];
        
        if (element.status === 'OK') {
          // Distance in miles (API returns in imperial when unitSystem is IMPERIAL)
          const distanceMiles = element.distance.value / 1609.34; // Convert meters to miles
          const durationText = element.duration.text;
          
          // Store driving distance and duration with marker
          marker.drivingDistance = distanceMiles;
          marker.drivingDuration = durationText;
          marker.distance = distanceMiles; // For compatibility
          
          if (distanceMiles <= this.nearbyRadius) {
            // Highlight nearby markers
            this.highlightMarker(marker, distanceMiles);
            nearbyCount++;
          } else {
            // Dim far markers
            this.dimMarker(marker);
          }
        } else {
          console.warn(`Could not calculate distance for marker ${index}: ${element.status}`);
          // Fall back to straight-line distance for this marker
          const markerPos = marker.getPosition();
          const distance = this.calculateDistance(
            this.userLocation.lat,
            this.userLocation.lng,
            markerPos.lat(),
            markerPos.lng()
          );
          marker.distance = distance;
          marker.drivingDistance = null;
          marker.drivingDuration = null;
          
          if (distance <= this.nearbyRadius) {
            this.highlightMarker(marker, distance);
            nearbyCount++;
          } else {
            this.dimMarker(marker);
          }
        }
      });
      
      // Update event cards with distance information
      this.updateEventCardsWithDistance();
      
      console.log(`📍 Found ${nearbyCount} trucks within ${this.nearbyRadius} miles driving distance`);
      
    } catch (error) {
      console.error('Failed to calculate driving distances:', error);
      // Fall back to straight-line distance calculation
      this.filterNearbyTrucksStraightLine();
    }
  }
  
  filterNearbyTrucksStraightLine() {
    // Fallback method using straight-line distance
    if (!this.userLocation) return;
    
    console.log('⚠️ Using straight-line distance as fallback');
    let nearbyCount = 0;
    
    this.markers.forEach((marker) => {
      const markerPos = marker.getPosition();
      const distance = this.calculateDistance(
        this.userLocation.lat,
        this.userLocation.lng,
        markerPos.lat(),
        markerPos.lng()
      );
      
      marker.distance = distance;
      marker.drivingDistance = null;
      marker.drivingDuration = null;
      
      if (distance <= this.nearbyRadius) {
        this.highlightMarker(marker, distance);
        nearbyCount++;
      } else {
        this.dimMarker(marker);
      }
    });
    
    this.updateEventCardsWithDistance();
    console.log(`📍 Found ${nearbyCount} trucks within ${this.nearbyRadius} miles (straight-line)`);
  }
  
  highlightMarker(marker, distance) {
    // Update marker icon to be more prominent
    marker.setIcon({
      url: (window.siteBaseUrl || '') + '/assets/images/pin.png',
      scaledSize: new google.maps.Size(40, 40), // Larger
      anchor: new google.maps.Point(20, 40)
    });
    
    // Make marker more visible
    marker.setOpacity(1);
    marker.setZIndex(100);
  }
  
  dimMarker(marker) {
    // Return marker to normal size but dimmed
    marker.setIcon({
      url: (window.siteBaseUrl || '') + '/assets/images/pin.png',
      scaledSize: new google.maps.Size(28, 28), // Smaller
      anchor: new google.maps.Point(14, 28)
    });
    
    marker.setOpacity(0.5);
    marker.setZIndex(1);
  }
  
  resetMarkerHighlights() {
    // Reset all markers to default state
    this.markers.forEach(marker => {
      marker.setIcon({
        url: (window.siteBaseUrl || '') + '/assets/images/pin.png',
        scaledSize: new google.maps.Size(32, 32),
        anchor: new google.maps.Point(16, 32)
      });
      marker.setOpacity(1);
      marker.setZIndex(1);
      marker.distance = null;
    });
  }
  
  updateEventCardsWithDistance() {
    if (!this.userLocation) {
      // Remove all distance badges
      document.querySelectorAll('.event-card__distance').forEach(el => el.remove());
      document.querySelectorAll('.event-card').forEach(card => {
        card.style.order = '';
        card.style.display = '';
      });
      
      // Reset list display
      const eventsList = document.getElementById('events-list');
      if (eventsList) {
        eventsList.style.display = '';
        eventsList.style.flexDirection = '';
      }
      return;
    }
    
    const eventCards = document.querySelectorAll('.event-card');
    
    eventCards.forEach(card => {
      const button = card.querySelector('[data-event-id]');
      if (!button) return;
      
      const lat = parseFloat(button.dataset.lat);
      const lng = parseFloat(button.dataset.lng);
      
      if (!lat || !lng) return;
      
      // Find the corresponding marker to get driving distance
      const marker = this.markers.find(m => {
        const pos = m.getPosition();
        return Math.abs(pos.lat() - lat) < 0.0001 && Math.abs(pos.lng() - lng) < 0.0001;
      });
      
      let distance, durationText;
      
      if (marker && marker.drivingDistance !== null) {
        // Use driving distance if available
        distance = marker.drivingDistance;
        durationText = marker.drivingDuration;
      } else {
        // Fall back to straight-line distance
        distance = this.calculateDistance(
          this.userLocation.lat,
          this.userLocation.lng,
          lat,
          lng
        );
        durationText = null;
      }
      
      // Remove existing distance badge if any
      const existingBadge = card.querySelector('.event-card__distance');
      if (existingBadge) {
        existingBadge.remove();
      }
      
      // Add distance badge
      const content = card.querySelector('.event-card__content');
      if (content && distance <= this.nearbyRadius) {
        const badge = document.createElement('div');
        badge.className = 'event-card__distance';
        
        if (durationText) {
          // Show both distance and duration for driving distance
          badge.innerHTML = `🚗 ${distance.toFixed(1)} miles • ${durationText}`;
        } else {
          // Show just distance for straight-line fallback
          badge.innerHTML = `📍 ${distance.toFixed(1)} miles away`;
        }
        
        content.appendChild(badge);
        
        // Sort nearby cards to top
        card.style.order = distance;
        card.style.display = 'flex'; // Ensure card is visible
      } else if (distance > this.nearbyRadius) {
        // Push far cards to bottom
        card.style.order = 1000 + distance;
        card.style.display = 'flex'; // Ensure card is visible
      }
    });
    
    // Make the event list container use flexbox for sorting
    const eventsList = document.getElementById('events-list');
    if (eventsList) {
      eventsList.style.display = 'flex';
      eventsList.style.flexDirection = 'column';
    }
    
    console.log(`📊 Updated ${eventCards.length} event cards with distance info`);
  }
  
  getEventsFromPage() {
    // Get events from server-rendered HTML
    const eventCards = document.querySelectorAll('.event-card');
    this.events = [];
    
    eventCards.forEach(card => {
      const button = card.querySelector('[data-event-id]');
      if (button) {
        // Get all the data we need from the rendered HTML
        const truckElement = card.querySelector('.event-card__truck');
        const venueElement = card.querySelector('.event-card__venue');
        const locationElement = card.querySelector('.event-card__location');
        
        // Extract address from location element
        let raw_address = '';
        let city = '';
        
        if (locationElement && !locationElement.classList.contains('event-card__location--unavailable')) {
          const locationText = locationElement.textContent.replace('📍 ', '');
          // If it contains a comma, split it (raw_address, city format)
          if (locationText.includes(',')) {
            const parts = locationText.split(',');
            raw_address = parts[0].trim();
            city = parts[1]?.trim() || '';
          } else {
            // Use the full text as address (formatted_address format)
            raw_address = locationText;
            city = '';
          }
        }
        
        // Find the full event data from window.siteData
        const eventId = button.dataset.eventId;
        const fullEventData = window.siteData?.events?.find(e => e.id === eventId) || {};
        
        const event = {
          id: button.dataset.eventId,
          lat: parseFloat(button.dataset.lat),
          lng: parseFloat(button.dataset.lng),
          truck_name: truckElement ? truckElement.textContent : '',
          venue: venueElement ? venueElement.textContent : '',
          raw_address: raw_address,
          city: city,
          start_ts: fullEventData.start_ts,
          end_ts: fullEventData.end_ts,
          source_url: fullEventData.source_url
        };
        
        // Filter events within 100 miles of Pittsburgh
        if (this.isWithinDistance(event)) {
          this.events.push(event);
        } else {
          console.log(`🚫 Filtering out event ${event.truck_name} at ${event.venue} (${event.city}) - too far from Pittsburgh`);
        }
      }
    });
    
    console.log(`Found ${this.events.length} events within ${this.maxDistanceMiles} miles of Pittsburgh`);
    return this.events;
  }
  
  isWithinDistance(event) {
    // Skip events without valid coordinates
    if (!event.lat || !event.lng || event.lat === 0 || event.lng === 0) {
      return false;
    }
    
    const distance = this.calculateDistance(
      this.pittsburghLat, 
      this.pittsburghLng, 
      event.lat, 
      event.lng
    );
    
    return distance <= this.maxDistanceMiles;
  }
  
  calculateDistance(lat1, lng1, lat2, lng2) {
    // Haversine formula to calculate distance between two points
    // Returns distance in miles
    
    // Convert to radians
    const lat1Rad = lat1 * Math.PI / 180;
    const lng1Rad = lng1 * Math.PI / 180;
    const lat2Rad = lat2 * Math.PI / 180;
    const lng2Rad = lng2 * Math.PI / 180;
    
    // Earth's radius in miles
    const earthRadius = 3959;
    
    // Calculate differences
    const dlat = lat2Rad - lat1Rad;
    const dlng = lng2Rad - lng1Rad;
    
    // Haversine formula
    const a = Math.sin(dlat/2)**2 + Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.sin(dlng/2)**2;
    const c = 2 * Math.asin(Math.sqrt(a));
    
    // Distance in miles
    return earthRadius * c;
  }
  
  formatEventDateTime(startTs, endTs) {
    if (!startTs) return 'Time TBD';
    
    const startDate = new Date(startTs);
    const endDate = endTs ? new Date(endTs) : null;
    
    // Format date to match event cards (e.g., "Sep 27")
    const dateOptions = { 
      month: 'short', 
      day: 'numeric' 
    };
    const dateStr = startDate.toLocaleDateString('en-US', dateOptions);
    
    // Format time in 24-hour format to match event cards (e.g., "09:08")
    const startTime = startDate.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
    
    let timeStr = startTime;
    if (endDate && endDate.getTime() !== startDate.getTime()) {
      const endTime = endDate.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: false 
      });
      timeStr = `${startTime} - ${endTime}`;
    } else {
      timeStr = `${startTime}+`;
    }
    
    return `${dateStr} ${timeStr}`;
  }
  
  initializeMap() {
    if (typeof google === 'undefined') {
      console.error('Google Maps API not loaded');
      return;
    }
    
    const mapElement = document.getElementById('main-map');
    if (!mapElement) return;
    
    // Default to Pittsburgh center
    const pittsburgh = { lat: 40.4406, lng: -79.9959 };
    
    this.map = new google.maps.Map(mapElement, {
      zoom: 12,
      center: pittsburgh,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      zoomControl: true,
      zoomControlOptions: {
        position: google.maps.ControlPosition.TOP_LEFT
      },
      styles: [
        {
          featureType: 'poi',
          elementType: 'labels',
          stylers: [{ visibility: 'off' }]
        }
      ]
    });
    
    this.addEventMarkers();
  }
  
  setupEventHandlers() {
    // Add click handlers for "View on Map" buttons
    document.querySelectorAll('[data-event-id]').forEach(button => {
      button.addEventListener('click', (e) => {
        e.preventDefault();
        const eventId = button.dataset.eventId;
        const lat = parseFloat(button.dataset.lat);
        const lng = parseFloat(button.dataset.lng);
        
        this.focusOnEvent({ id: eventId, lat: lat, lng: lng });
      });
    });

    this.setupPinButtons();
  }

  initializeFavorites() {
    this.favoriteTrucks = this.loadFavoriteTrucks();
    this.setupFavoriteListHandlers();
    this.renderFavoriteTrucks();
  }

  setupPinButtons() {
    const pinButtons = document.querySelectorAll('.event-card__pin');
    pinButtons.forEach(button => {
      if (button.dataset.pinHandlerAttached === 'true') {
        return;
      }

      const truckName = this.getTruckNameFromButton(button);
      const truckId = this.normalizeTruckId(button.dataset.truckId) || this.generateTruckIdFromName(truckName);
      if (truckId) {
        button.dataset.truckId = truckId;
      }
      if (truckName) {
        button.dataset.truckName = truckName;
      }

      button.addEventListener('click', () => {
        const currentName = this.getTruckNameFromButton(button);
        const currentId = this.normalizeTruckId(button.dataset.truckId) || this.generateTruckIdFromName(currentName);
        this.toggleFavorite(currentId, currentName);
      });

      button.dataset.pinHandlerAttached = 'true';
    });

    this.updateAllPinButtons();
  }

  setupFavoriteListHandlers() {
    const favoriteList = document.getElementById('favorite-trucks-list');
    if (!favoriteList || favoriteList.dataset.favoriteHandlerAttached === 'true') {
      return;
    }

    favoriteList.addEventListener('click', (event) => {
      const target = event.target.closest('.favorite-truck');
      if (!target) {
        return;
      }

      const truckId = this.normalizeTruckId(target.dataset.truckId);
      const truckName = this.normalizeTruckName(target.dataset.truckName);
      this.handleFavoriteTruckClick(truckId, truckName);
    });

    favoriteList.dataset.favoriteHandlerAttached = 'true';
  }

  handleFavoriteTruckClick(truckId, truckName) {
    if (!truckId) {
      return;
    }

    this.focusOnTruck(truckId, truckName);
    this.highlightEventCard(truckId);
  }

  loadFavoriteTrucks() {
    if (typeof window === 'undefined' || !window.localStorage) {
      return new Map();
    }

    try {
      const stored = window.localStorage.getItem(this.favoriteStorageKey);
      if (!stored) {
        return new Map();
      }

      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) {
        return new Map();
      }

      const favorites = new Map();
      parsed.forEach(item => {
        if (item && item.id) {
          const id = this.normalizeTruckId(item.id);
          const name = this.normalizeTruckName(item.name) || id;
          if (id) {
            favorites.set(id, name);
          }
        }
      });

      return favorites;
    } catch (error) {
      console.warn('Failed to load favorite trucks from storage:', error);
      return new Map();
    }
  }

  saveFavoriteTrucks() {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    try {
      const serialized = Array.from(this.favoriteTrucks.entries()).map(([id, name]) => ({ id, name }));
      window.localStorage.setItem(this.favoriteStorageKey, JSON.stringify(serialized));
    } catch (error) {
      console.warn('Failed to save favorite trucks to storage:', error);
    }
  }

  toggleFavorite(truckId, truckName) {
    const id = this.normalizeTruckId(truckId);
    if (!id) {
      return;
    }

    const name = this.normalizeTruckName(truckName) || id;

    if (this.favoriteTrucks.has(id)) {
      this.favoriteTrucks.delete(id);
    } else {
      this.favoriteTrucks.set(id, name);
    }

    this.saveFavoriteTrucks();
    this.renderFavoriteTrucks();
    this.updateAllPinButtons();
  }

  normalizeTruckId(truckId) {
    if (!truckId) {
      return '';
    }
    return truckId.toString().trim();
  }

  normalizeTruckName(truckName) {
    if (!truckName) {
      return '';
    }
    return truckName.toString().trim();
  }

  generateTruckIdFromName(truckName) {
    const normalized = this.normalizeTruckName(truckName);
    if (!normalized) {
      return '';
    }
    const slug = normalized.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return slug || normalized;
  }

  updateAllPinButtons() {
    const pinButtons = document.querySelectorAll('.event-card__pin');
    pinButtons.forEach(button => {
      const truckId = this.normalizeTruckId(button.dataset.truckId);
      const truckName = this.getTruckNameFromButton(button) || truckId;
      const isFavorite = truckId ? this.favoriteTrucks.has(truckId) : false;
      this.updatePinButton(button, isFavorite, truckName);
    });
  }

  updatePinButton(button, isFavorite, truckName) {
    if (!button) {
      return;
    }

    const labelName = truckName && truckName.trim() ? truckName : 'this truck';
    const icon = button.querySelector('.event-card__pin-icon');
    const text = button.querySelector('.event-card__pin-text');
    button.setAttribute('aria-pressed', isFavorite ? 'true' : 'false');
    button.setAttribute('aria-label', isFavorite ? `Unpin ${labelName}` : `Pin ${labelName}`);
    button.classList.toggle('event-card__pin--active', Boolean(isFavorite));

    if (icon) {
      icon.textContent = isFavorite ? '⭐' : '📌';
    }

    if (text) {
      text.textContent = isFavorite ? 'Pinned' : 'Pin Truck';
    }
  }

  focusOnTruck(truckId, truckName) {
    if (!this.map) {
      return;
    }

    const id = this.normalizeTruckId(truckId);
    const name = this.normalizeTruckName(truckName);
    let marker = null;
    if (id && this.markersByTruckId.has(id)) {
      const markerList = this.markersByTruckId.get(id) || [];
      marker = markerList[0] || null;
    }

    if (!marker) {
      marker = this.findMarkerByTruckId(id, name);
    }

    let position = marker ? marker.getPosition() : null;

    if (!marker || !position) {
      const fallbackEvent = this.findEventByTruckId(id, name);
      if (fallbackEvent && fallbackEvent.lat && fallbackEvent.lng) {
        position = new google.maps.LatLng(parseFloat(fallbackEvent.lat), parseFloat(fallbackEvent.lng));
      }
    }

    if (!position) {
      console.warn(`No marker or position found for truck ${name || id}`);
      return;
    }

    this.map.panTo(position);
    if (this.map.getZoom() < 15) {
      this.map.setZoom(15);
    }

    if (marker) {
      const markerIndex = this.markers.indexOf(marker);
      if (markerIndex !== -1) {
        const infoWindow = this.infoWindows[markerIndex];
        if (infoWindow) {
          this.closeAllInfoWindows();
          if (marker.eventData) {
            infoWindow.setContent(this.createInfoWindowContent(marker.eventData));
          }
          infoWindow.open(this.map, marker);
        }
      }
    }
  }

  findMarkerByTruckId(truckId, truckName) {
    const normalizedId = this.normalizeTruckId(truckId);
    if (normalizedId && this.markersByTruckId.has(normalizedId)) {
      const markerList = this.markersByTruckId.get(normalizedId) || [];
      if (markerList.length > 0) {
        return markerList[0];
      }
    }

    const normalizedName = this.normalizeTruckName(truckName);
    if (normalizedName) {
      const matchedByName = this.markers.find(marker => {
        if (!marker.eventData || !marker.eventData.truck_name) {
          return false;
        }
        return this.normalizeTruckName(marker.eventData.truck_name) === normalizedName;
      });
      if (matchedByName) {
        return matchedByName;
      }
    }

    return null;
  }

  findEventByTruckId(truckId, truckName) {
    const normalizedId = this.normalizeTruckId(truckId);
    if (normalizedId) {
      const matchById = this.events.find(event => this.generateTruckIdFromName(event.truck_name) === normalizedId);
      if (matchById) {
        return matchById;
      }
    }

    const normalizedName = this.normalizeTruckName(truckName);
    if (normalizedName) {
      const matchByName = this.events.find(event => this.normalizeTruckName(event.truck_name) === normalizedName);
      if (matchByName) {
        return matchByName;
      }
    }

    return null;
  }

  highlightEventCard(truckId) {
    const card = this.findEventCardByTruckId(truckId);
    if (!card) {
      return;
    }

    if (typeof card.scrollIntoView === 'function') {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    if (this.activeHighlightCard && this.activeHighlightCard !== card) {
      this.activeHighlightCard.classList.remove('event-card--highlight');
    }

    card.classList.add('event-card--highlight');
    this.activeHighlightCard = card;

    if (this.activeHighlightTimer) {
      clearTimeout(this.activeHighlightTimer);
    }

    const clearHighlight = () => {
      card.classList.remove('event-card--highlight');
      this.activeHighlightCard = null;
      this.activeHighlightTimer = null;
    };

    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      this.activeHighlightTimer = window.setTimeout(clearHighlight, 2000);
    } else {
      clearHighlight();
    }
  }

  findEventCardByTruckId(truckId) {
    const id = this.normalizeTruckId(truckId);
    if (!id) {
      return null;
    }

    const selectorId = this.escapeSelector(id);
    return document.querySelector(`.event-card[data-truck-id="${selectorId}"]`);
  }

  escapeSelector(value) {
    if (!value) {
      return '';
    }

    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
      return CSS.escape(value);
    }

    return value.replace(/([!"#$%&'()*+,./:;<=>?@\[\\\]\^`{|}~])/g, '\\$1');
  }

  renderFavoriteTrucks() {
    const container = document.getElementById('favorite-trucks');
    const list = document.getElementById('favorite-trucks-list');

    if (!container || !list) {
      return;
    }

    list.innerHTML = '';

    if (this.favoriteTrucks.size === 0) {
      container.hidden = true;
      return;
    }

    container.hidden = false;

    this.favoriteTrucks.forEach((name, id) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'favorite-truck';
      item.dataset.truckId = id;
      item.dataset.truckName = name;
      item.setAttribute('aria-label', `View ${name} on the map`);

      const emojiSpan = document.createElement('span');
      emojiSpan.className = 'favorite-truck__emoji';
      emojiSpan.setAttribute('aria-hidden', 'true');
      emojiSpan.textContent = this.favoriteEmoji;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'favorite-truck__name';
      nameSpan.textContent = name;

      item.append(emojiSpan, nameSpan);
      list.appendChild(item);
    });
  }

  getTruckNameFromButton(button) {
    if (!button) {
      return '';
    }

    if (button.dataset.truckName) {
      return this.normalizeTruckName(button.dataset.truckName);
    }

    const card = button.closest('.event-card');
    if (!card) {
      return '';
    }

    if (card.dataset.truckName) {
      return this.normalizeTruckName(card.dataset.truckName);
    }

    const truckElement = card.querySelector('.event-card__truck');
    return this.normalizeTruckName(truckElement ? truckElement.textContent : '');
  }
  
  addEventMarkers() {
    // Clear existing markers and info windows
    this.clearMarkers();
    
    if (!this.map) {
      console.error('Map not initialized');
      return;
    }
    
    console.log(`Adding markers for ${this.events.length} events`);
    
    const bounds = new google.maps.LatLngBounds();
    let hasValidLocation = false;
    let validEvents = 0;
    
    this.events.forEach((event, index) => {
      if (event.lat && event.lng && event.lat !== 0 && event.lng !== 0) {
        const position = { lat: parseFloat(event.lat), lng: parseFloat(event.lng) };
        console.log(`Creating marker ${index + 1}: ${event.truck_name} at ${position.lat}, ${position.lng}`);
        
        const eventDateTime = this.formatEventDateTime(event.start_ts, event.end_ts);
        
        const marker = new google.maps.Marker({
          position: position,
          map: this.map,
          title: `${event.truck_name} at ${event.venue} - ${eventDateTime}`,
          icon: {
            url: (window.siteBaseUrl || '') + '/assets/images/pin.png',
            scaledSize: new google.maps.Size(32, 32),
            anchor: new google.maps.Point(16, 32)
          }
        });
        
        // Store event data with marker for weather updates
        marker.eventData = event;
        marker.truckId = this.generateTruckIdFromName(event.truck_name);
        marker.truckName = event.truck_name;
        if (marker.truckId) {
          if (!this.markersByTruckId.has(marker.truckId)) {
            this.markersByTruckId.set(marker.truckId, []);
          }
          this.markersByTruckId.get(marker.truckId).push(marker);
        }
        
        const infoWindow = new google.maps.InfoWindow({
          content: this.createInfoWindowContent(event)
        });
        
        marker.addListener('click', () => {
          this.closeAllInfoWindows();
          // Refresh content with latest weather data
          infoWindow.setContent(this.createInfoWindowContent(event));
          infoWindow.open(this.map, marker);
        });
        
        this.markers.push(marker);
        this.infoWindows.push(infoWindow);
        bounds.extend(position);
        hasValidLocation = true;
        validEvents++;
      } else {
        console.log(`Skipping event ${index + 1}: ${event.truck_name} - invalid coordinates (${event.lat}, ${event.lng})`);
      }
    });
    
    console.log(`Created ${validEvents} markers`);
    
    // Fit map to show all markers
    if (hasValidLocation && this.markers.length > 0) {
      this.map.fitBounds(bounds);
      
      // Don't zoom in too much if there's only one marker
      if (this.markers.length === 1) {
        this.map.setZoom(15);
      }
    } else {
      console.log('No valid locations found for markers');
    }
  }
  
  clearMarkers() {
    // Remove all markers and weather labels from map
    this.markers.forEach(marker => {
      if (marker.weatherLabel) {
        marker.weatherLabel.setMap(null);
      }
      marker.setMap(null);
    });
    this.markers = [];
    this.markersByTruckId.clear();
    
    // Close all info windows
    this.infoWindows.forEach(infoWindow => {
      infoWindow.close();
    });
    this.infoWindows = [];
  }
  
  closeAllInfoWindows() {
    this.infoWindows.forEach(infoWindow => {
      infoWindow.close();
    });
  }
  
  createInfoWindowContent(event) {
    const eventDateTime = this.formatEventDateTime(event.start_ts, event.end_ts);
    
    // Determine the source platform and create appropriate link text
    let sourceLinkText = 'View Source';
    if (event.source_url) {
      if (event.source_url.includes('instagram.com')) {
        sourceLinkText = 'View on Instagram';
      } else if (event.source_url.includes('facebook.com')) {
        sourceLinkText = 'View on Facebook';
      } else if (event.source_url.includes('twitter.com') || event.source_url.includes('x.com')) {
        sourceLinkText = 'View on Twitter';
      }
    }
    
    // Get weather data if available
    let weatherHTML = '';
    if (this.weatherEnabled && event.lat && event.lng) {
      const weather = this.getWeatherForLocation(event.lat, event.lng);
      if (weather && !weather.error) {
        weatherHTML = `
          <div class="map-info__weather">
            <div class="weather-summary">
              <span class="weather-icon">${weather.emoji}</span>
              <span class="weather-temp">${weather.temp}°F</span>
              <span class="weather-condition">${weather.description}</span>
            </div>
            <div class="weather-details">
              ${weather.precipitation > 0 ? `<span>💧 ${weather.precipitation}% chance of rain</span>` : ''}
              ${weather.windSpeed ? `<span>💨 Wind: ${weather.windSpeed} mph ${weather.windDirection}</span>` : ''}
            </div>
          </div>
        `;
      }
    }
    
    return `
      <div class="map-info">
        <h3 class="map-info__title">${event.truck_name}</h3>
        <p class="map-info__venue">${event.venue}</p>
        <p class="map-info__datetime">📅 ${eventDateTime}</p>
        <p class="map-info__address">${event.raw_address}${event.city ? ', ' + event.city : ''}</p>
        ${weatherHTML}
        <div class="map-info__actions">
          <a href="https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}" target="_blank" class="btn btn--small btn--secondary">Directions</a>
          ${event.source_url ? `<a href="${event.source_url}" target="_blank" class="btn btn--small btn--primary">${sourceLinkText}</a>` : ''}
        </div>
      </div>
    `;
  }
  
  
  focusOnEvent(event) {
    if (!this.map) return;
    
    // Find the marker for this event
    const markerIndex = this.markers.findIndex(marker => {
      const position = marker.getPosition();
      return position.lat() === parseFloat(event.lat) && position.lng() === parseFloat(event.lng);
    });
    
    if (markerIndex !== -1) {
      const marker = this.markers[markerIndex];
      const infoWindow = this.infoWindows[markerIndex];
      
      // Close all other info windows
      this.closeAllInfoWindows();
      
      // Open the info window for this marker
      infoWindow.open(this.map, marker);
      
      // Center the map on this marker
      this.map.setCenter(marker.getPosition());
      this.map.setZoom(16);
    }
  }
  
  
  showError(message) {
    const eventsList = document.getElementById('events-list');
    if (eventsList) {
      eventsList.innerHTML = `
        <div class="empty">
          <div class="empty__icon">⚠️</div>
          <h3 class="empty__title">Error</h3>
          <p class="empty__description">${message}</p>
        </div>
      `;
    }
  }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.foodTruckApp = new FoodTruckApp();
});

// Global function for initialization
function initMapAndHandlers() {
  if (window.foodTruckApp) {
    return window.foodTruckApp;
  }
  window.foodTruckApp = new FoodTruckApp();
  return window.foodTruckApp;
}

// Global functions for individual event/truck pages
function initEventMap(mapId, eventData) {
  if (typeof google === 'undefined') {
    console.error('Google Maps API not loaded');
    return;
  }
  
  const mapElement = document.getElementById(mapId);
  if (!mapElement) return;
  
  const map = new google.maps.Map(mapElement, {
    zoom: 15,
    center: { lat: parseFloat(eventData.lat), lng: parseFloat(eventData.lng) },
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
    zoomControl: true
  });
  
  const marker = new google.maps.Marker({
    position: { lat: parseFloat(eventData.lat), lng: parseFloat(eventData.lng) },
    map: map,
    title: `${eventData.truck} at ${eventData.venue}`,
    icon: {
      url: (window.siteBaseUrl || '') + '/assets/images/pin.png',
      scaledSize: new google.maps.Size(32, 32),
      anchor: new google.maps.Point(16, 32)
    }
  });
  
  const infoWindow = new google.maps.InfoWindow({
    content: `
      <div>
        <h3>${eventData.truck}</h3>
        <p><strong>${eventData.venue}</strong></p>
        <p>${eventData.time}</p>
      </div>
    `
  });
  
  infoWindow.open(map, marker);
}

function initTruckMap(mapId, events) {
  if (typeof google === 'undefined') {
    console.error('Google Maps API not loaded');
    return;
  }
  
  const mapElement = document.getElementById(mapId);
  if (!mapElement) return;
  
  // Pittsburgh coordinates for distance filtering
  const pittsburghLat = 40.4406;
  const pittsburghLng = -79.9959;
  const maxDistanceMiles = 100;
  
  // Distance calculation function
  function calculateDistance(lat1, lng1, lat2, lng2) {
    const lat1Rad = lat1 * Math.PI / 180;
    const lng1Rad = lng1 * Math.PI / 180;
    const lat2Rad = lat2 * Math.PI / 180;
    const lng2Rad = lng2 * Math.PI / 180;
    
    const earthRadius = 3959;
    const dlat = lat2Rad - lat1Rad;
    const dlng = lng2Rad - lng1Rad;
    
    const a = Math.sin(dlat/2)**2 + Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.sin(dlng/2)**2;
    const c = 2 * Math.asin(Math.sqrt(a));
    
    return earthRadius * c;
  }
  
  // Filter events within 100 miles of Pittsburgh
  const filteredEvents = events.filter(event => {
    if (!event.lat || !event.lng || event.lat === 0 || event.lng === 0) {
      return false;
    }
    
    const distance = calculateDistance(pittsburghLat, pittsburghLng, event.lat, event.lng);
    return distance <= maxDistanceMiles;
  });
  
  console.log(`Filtered truck events: ${filteredEvents.length} within ${maxDistanceMiles} miles of Pittsburgh (from ${events.length} total)`);
  
  const bounds = new google.maps.LatLngBounds();
  const map = new google.maps.Map(mapElement, {
    zoom: 12,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
    zoomControl: true
  });
  
  // Date formatting helper function
  function formatEventDateTime(startTs, endTs) {
    if (!startTs) return 'Time TBD';
    
    const startDate = new Date(startTs);
    const endDate = endTs ? new Date(endTs) : null;
    
    // Format date to match event cards (e.g., "Sep 27")
    const dateOptions = { 
      month: 'short', 
      day: 'numeric' 
    };
    const dateStr = startDate.toLocaleDateString('en-US', dateOptions);
    
    // Format time in 24-hour format to match event cards (e.g., "09:08")
    const startTime = startDate.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
    
    let timeStr = startTime;
    if (endDate && endDate.getTime() !== startDate.getTime()) {
      const endTime = endDate.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: false 
      });
      timeStr = `${startTime} - ${endTime}`;
    } else {
      timeStr = `${startTime}+`;
    }
    
    return `${dateStr} ${timeStr}`;
  }
  
  filteredEvents.forEach(event => {
    if (event.lat && event.lng) {
      const position = { lat: parseFloat(event.lat), lng: parseFloat(event.lng) };
      const eventDateTime = formatEventDateTime(event.start_ts, event.end_ts);
      
      const marker = new google.maps.Marker({
        position: position,
        map: map,
        title: `${event.venue} - ${eventDateTime}`,
        icon: {
          url: (window.siteBaseUrl || '') + '/assets/images/pin.png',
          scaledSize: new google.maps.Size(32, 32),
          anchor: new google.maps.Point(16, 32)
        }
      });
      
      // Determine the source platform and create appropriate link text
      let sourceLinkText = 'View Source';
      if (event.source_url) {
        if (event.source_url.includes('instagram.com')) {
          sourceLinkText = 'View on Instagram';
        } else if (event.source_url.includes('facebook.com')) {
          sourceLinkText = 'View on Facebook';
        } else if (event.source_url.includes('twitter.com') || event.source_url.includes('x.com')) {
          sourceLinkText = 'View on Twitter';
        }
      }
      
      const infoWindow = new google.maps.InfoWindow({
        content: `
          <div>
            <h3>${event.venue}</h3>
            <p><strong>📅 ${eventDateTime}</strong></p>
            <div style="margin-top: 10px;">
              ${event.source_url ? `<a href="${event.source_url}" target="_blank" class="btn btn--small btn--primary">${sourceLinkText}</a>` : ''}
            </div>
          </div>
        `
      });
      
      marker.addListener('click', () => {
        infoWindow.open(map, marker);
      });
      
      bounds.extend(position);
    }
  });
  
  if (filteredEvents.length > 0) {
    map.fitBounds(bounds);
  }
}