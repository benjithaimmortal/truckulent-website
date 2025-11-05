// Weather service for fetching and caching weather data from OpenWeatherMap
class WeatherService {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://api.openweathermap.org/data/2.5';
    this.tileUrl = 'https://tile.openweathermap.org/map';
    this.cache = new Map();
    this.cacheExpiration = 10 * 60 * 1000; // 10 minutes in milliseconds
  }

  /**
   * Get weather data for a specific location
   * @param {number} lat - Latitude
   * @param {number} lng - Longitude
   * @returns {Promise<Object>} Weather data
   */
  async getWeather(lat, lng) {
    // Round coordinates to reduce cache misses for nearby locations
    const roundedLat = Math.round(lat * 100) / 100;
    const roundedLng = Math.round(lng * 100) / 100;
    const cacheKey = `${roundedLat},${roundedLng}`;

    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.cacheExpiration) {
      console.log(`☁️ Weather cache hit for ${cacheKey}`);
      return cached.data;
    }

    // Fetch fresh data
    try {
      console.log(`🌤️ Fetching weather for ${cacheKey}`);
      const url = `${this.baseUrl}/weather?lat=${roundedLat}&lon=${roundedLng}&appid=${this.apiKey}&units=imperial`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Weather API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const weatherData = this.parseWeatherData(data);

      // Cache the result
      this.cache.set(cacheKey, {
        data: weatherData,
        timestamp: Date.now()
      });

      return weatherData;
    } catch (error) {
      console.error('Failed to fetch weather:', error);
      return this.getDefaultWeather();
    }
  }

  /**
   * Get weather for multiple locations efficiently
   * Groups nearby locations to minimize API calls
   * @param {Array<{lat: number, lng: number}>} locations
   * @returns {Promise<Map>} Map of location keys to weather data
   */
  async getWeatherForLocations(locations) {
    const weatherMap = new Map();
    const uniqueLocations = this.deduplicateLocations(locations);

    // Fetch weather for each unique location
    const promises = uniqueLocations.map(async ({ lat, lng, key }) => {
      const weather = await this.getWeather(lat, lng);
      return { key, weather };
    });

    const results = await Promise.all(promises);
    results.forEach(({ key, weather }) => {
      weatherMap.set(key, weather);
    });

    return weatherMap;
  }

  /**
   * Deduplicate locations that are very close to each other
   * @param {Array<{lat: number, lng: number}>} locations
   * @returns {Array<{lat: number, lng: number, key: string}>}
   */
  deduplicateLocations(locations) {
    const unique = [];
    const seen = new Set();

    locations.forEach(({ lat, lng }) => {
      const roundedLat = Math.round(lat * 100) / 100;
      const roundedLng = Math.round(lng * 100) / 100;
      const key = `${roundedLat},${roundedLng}`;

      if (!seen.has(key)) {
        seen.add(key);
        unique.push({ lat: roundedLat, lng: roundedLng, key });
      }
    });

    return unique;
  }

  /**
   * Parse raw OpenWeatherMap data into a clean format
   * @param {Object} data - Raw API response
   * @returns {Object} Parsed weather data
   */
  parseWeatherData(data) {
    const weather = data.weather?.[0] || {};
    const main = data.main || {};
    const wind = data.wind || {};
    const clouds = data.clouds || {};
    const rain = data.rain || {};

    return {
      // Current conditions
      condition: weather.main || 'Unknown',
      description: weather.description || 'No data',
      icon: weather.icon || '01d',

      // Temperature
      temp: Math.round(main.temp || 0),
      feelsLike: Math.round(main.feels_like || 0),
      tempMin: Math.round(main.temp_min || 0),
      tempMax: Math.round(main.temp_max || 0),

      // Other metrics
      humidity: main.humidity || 0,
      pressure: main.pressure || 0,
      windSpeed: Math.round(wind.speed || 0),
      windDirection: this.getWindDirection(wind.deg),
      cloudCover: clouds.all || 0,
      
      // Precipitation
      rainVolume: rain['1h'] || 0,
      precipitation: this.getPrecipitationChance(weather.id),

      // Display helpers
      emoji: this.getWeatherEmoji(weather.id, weather.icon),
      summary: this.getWeatherSummary(weather.main, main.temp, rain['1h']),
      
      // Raw data
      raw: data
    };
  }

  /**
   * Get weather emoji based on weather condition code
   * @param {number} weatherCode - OpenWeatherMap weather code
   * @param {string} icon - OpenWeatherMap icon code
   * @returns {string} Weather emoji
   */
  getWeatherEmoji(weatherCode, icon) {
    // Weather codes: https://openweathermap.org/weather-conditions
    const isNight = icon?.endsWith('n');

    if (weatherCode >= 200 && weatherCode < 300) {
      return '⛈️'; // Thunderstorm
    } else if (weatherCode >= 300 && weatherCode < 400) {
      return '🌦️'; // Drizzle
    } else if (weatherCode >= 500 && weatherCode < 600) {
      return '🌧️'; // Rain
    } else if (weatherCode >= 600 && weatherCode < 700) {
      return '❄️'; // Snow
    } else if (weatherCode >= 700 && weatherCode < 800) {
      return '🌫️'; // Atmosphere (fog, mist, etc.)
    } else if (weatherCode === 800) {
      return isNight ? '🌙' : '☀️'; // Clear
    } else if (weatherCode === 801 || weatherCode === 802) {
      return isNight ? '☁️' : '🌤️'; // Partly cloudy
    } else if (weatherCode === 803 || weatherCode === 804) {
      return '☁️'; // Cloudy
    }
    return '🌡️'; // Default
  }

  /**
   * Get approximate precipitation chance based on weather code
   * @param {number} weatherCode
   * @returns {number} Precipitation percentage (0-100)
   */
  getPrecipitationChance(weatherCode) {
    if (weatherCode >= 200 && weatherCode < 300) return 90; // Thunderstorm
    if (weatherCode >= 300 && weatherCode < 400) return 60; // Drizzle
    if (weatherCode >= 500 && weatherCode < 600) return 80; // Rain
    if (weatherCode >= 600 && weatherCode < 700) return 85; // Snow
    if (weatherCode === 800) return 0; // Clear
    if (weatherCode === 801 || weatherCode === 802) return 20; // Partly cloudy
    if (weatherCode === 803 || weatherCode === 804) return 30; // Cloudy
    return 10; // Default low chance
  }

  /**
   * Get wind direction from degrees
   * @param {number} degrees - Wind direction in degrees
   * @returns {string} Compass direction (N, NE, E, etc.)
   */
  getWindDirection(degrees) {
    if (degrees === undefined) return 'N/A';
    
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round(((degrees %= 360) < 0 ? degrees + 360 : degrees) / 45) % 8;
    return directions[index];
  }

  /**
   * Get a human-readable weather summary
   * @param {string} condition
   * @param {number} temp
   * @param {number} rain
   * @returns {string}
   */
  getWeatherSummary(condition, temp, rain) {
    const tempDesc = temp > 75 ? 'warm' : temp > 60 ? 'pleasant' : temp > 45 ? 'cool' : 'cold';
    const rainDesc = rain > 0 ? ' with rain' : '';
    return `${condition}${rainDesc}, ${tempDesc}`;
  }

  /**
   * Get default weather data for error states
   * @returns {Object}
   */
  getDefaultWeather() {
    return {
      condition: 'Unknown',
      description: 'Weather data unavailable',
      icon: '01d',
      temp: null,
      feelsLike: null,
      tempMin: null,
      tempMax: null,
      humidity: null,
      windSpeed: null,
      windDirection: null,
      cloudCover: null,
      rainVolume: null,
      precipitation: null,
      emoji: '🌡️',
      summary: 'Weather data unavailable',
      error: true
    };
  }

  /**
   * Create a weather tile overlay for Google Maps
   * @param {string} layer - Layer type: 'temp_new', 'precipitation_new', 'clouds_new', 'wind_new'
   * @param {Object} options - Overlay options
   * @returns {google.maps.ImageMapType}
   */
  createWeatherTileLayer(layer = 'precipitation_new', options = {}) {
    const defaultOptions = {
      opacity: 0.6,
      name: 'Weather',
      minZoom: 0,
      maxZoom: 18
    };

    const mergedOptions = { ...defaultOptions, ...options };

    return new google.maps.ImageMapType({
      getTileUrl: (coord, zoom) => {
        return `${this.tileUrl}/${layer}/${zoom}/${coord.x}/${coord.y}.png?appid=${this.apiKey}`;
      },
      tileSize: new google.maps.Size(256, 256),
      opacity: mergedOptions.opacity,
      name: mergedOptions.name,
      minZoom: mergedOptions.minZoom,
      maxZoom: mergedOptions.maxZoom
    });
  }

  /**
   * Clear the weather cache
   */
  clearCache() {
    this.cache.clear();
    console.log('🧹 Weather cache cleared');
  }

  /**
   * Get cache statistics
   * @returns {Object}
   */
  getCacheStats() {
    return {
      size: this.cache.size,
      entries: Array.from(this.cache.keys())
    };
  }
}

// Export for use in other modules
if (typeof window !== 'undefined') {
  window.WeatherService = WeatherService;
}

