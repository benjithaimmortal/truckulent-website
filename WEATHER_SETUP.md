# Weather Overlay Setup Guide

## Overview
The weather overlay feature adds real-time weather information to the food truck map, helping users plan their visits with current weather conditions and forecasts.

## Features Implemented

✅ **Weather Service Integration**
- OpenWeatherMap API integration
- Automatic weather data caching (10 minutes)
- Batch API requests for multiple locations
- Error handling and fallback states

✅ **Map Weather Overlay**
- Precipitation radar tile layer
- Toggle on/off functionality
- Semi-transparent overlay (50% opacity)
- Smooth animations

✅ **Weather in Info Windows**
- Current temperature and conditions
- Weather emoji icons
- Precipitation chance
- Wind speed and direction
- Auto-updates when weather overlay is enabled

✅ **UI Components**
- Weather toggle button (top-right of map)
- Collapsible weather legend
- Loading states with spinner
- Active state indicators

✅ **Mobile Responsive**
- Touch-friendly toggle button (44x44px)
- Compact legend on small screens
- Icon-only button on mobile
- Optimized for all screen sizes

---

## Setup Instructions

### Step 1: Get OpenWeatherMap API Key

**🔑 You'll need to do this now to enable the weather feature:**

1. Go to [OpenWeatherMap](https://openweathermap.org/api)
2. Click "Sign Up" (free tier is sufficient)
3. Create an account and verify your email
4. Navigate to your [API Keys page](https://home.openweathermap.org/api_keys)
5. Copy your API key (it looks like: `abc123def456ghi789jkl012mno345pq`)

> **Note:** It may take up to 2 hours for your API key to become active after signup.

### Step 2: Configure Environment Variables

1. **Copy the example environment file** (if you haven't already):
   ```bash
   cp env.example .env
   ```

2. **Add your OpenWeatherMap API key** to `.env`:
   ```bash
   # Weather API
   OPENWEATHERMAP_API_KEY=your_actual_api_key_here
   ```

3. **Verify all required keys are set**:
   ```bash
   cat .env
   ```
   
   You should see:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `GOOGLE_MAPS_API_KEY`
   - `GOOGLE_GEOCODING_API_KEY`
   - `OPENWEATHERMAP_API_KEY` ← **New!**

### Step 3: Build and Test

1. **Install dependencies** (if not already done):
   ```bash
   bundle install
   ```

2. **Start the development server**:
   ```bash
   bundle exec jekyll serve --livereload
   ```

3. **Open your browser** to `http://localhost:4000`

4. **Test the weather feature**:
   - Look for the weather button (🌡️) in the top-right corner of the map
   - Click it to enable weather overlay
   - The button should show a loading spinner, then change to active state (🌤️)
   - A weather legend should appear below the button
   - Click on any event marker to see weather info in the popup

---

## How It Works

### Data Flow

```
User clicks Weather button
    ↓
JavaScript fetches weather for all event locations
    ↓
OpenWeatherMap API returns current conditions
    ↓
Weather data cached for 10 minutes
    ↓
Map overlay + info windows display weather
```

### API Usage

**Free Tier Limits:**
- 1,000 calls/day
- 60 calls/minute

**Optimization:**
- Coordinates rounded to 2 decimals (reduces unique locations)
- 10-minute cache per location
- Batch requests for all locations at once
- Only fetches when weather overlay is enabled

**Estimated Usage:**
- ~30 unique locations on average
- 1 batch request per page load when enabled
- ~180 requests/hour during peak usage
- Well within free tier limits ✅

---

## User Experience

### Weather Toggle Button
- **Location:** Top-right corner of map
- **States:**
  - Inactive: 🌡️ Weather (gray)
  - Loading: 🔄 Loading... (spinning)
  - Active: 🌤️ Weather (highlighted)
- **Mobile:** Icon only on screens < 768px

### Weather Legend
- **Visibility:** Shows when weather is enabled
- **Contents:** Weather emoji key (Clear, Cloudy, Rain, etc.)
- **Position:** Below toggle button
- **Animation:** Smooth fade-in/out

### Info Windows (Event Popups)
When weather is enabled, each event shows:
- Weather emoji and temperature (e.g., ☀️ 72°F)
- Condition description (e.g., "partly cloudy")
- Precipitation chance (if > 0%)
- Wind speed and direction (if available)

### Map Overlay
- Semi-transparent precipitation layer
- Shows current radar/weather patterns
- Updates every 10 minutes
- Can be toggled on/off independently

---

## Troubleshooting

### Weather button shows but nothing happens
**Issue:** API key not configured or invalid

**Solution:**
1. Check `.env` file has `OPENWEATHERMAP_API_KEY`
2. Verify key is active (may take 2 hours after signup)
3. Check browser console for error messages
4. Restart Jekyll server after adding the key

### Weather overlay shows but no data in popups
**Issue:** API request failed or cached data expired

**Solution:**
1. Open browser console and look for errors
2. Check network tab for failed API requests
3. Verify API key hasn't hit rate limits
4. Clear cache and reload page

### "Weather data unavailable" in info windows
**Issue:** API returned error for that location

**Solution:**
- This is expected for invalid coordinates
- Will fall back gracefully without breaking the map
- Check if event has valid lat/lng values

### Console shows "Weather service not available"
**Issue:** API key not being passed to frontend

**Solution:**
1. Verify `_plugins/env_vars.rb` includes `openweathermap_api_key`
2. Check `_layouts/default.html` passes key to `window.openWeatherMapApiKey`
3. Restart Jekyll server

---

## API Rate Limits & Costs

### Free Tier (Current)
- **1,000 calls/day** - Sufficient for development and moderate production use
- **60 calls/minute** - Enough for batch requests
- **$0/month** - Completely free

### If You Need More
OpenWeatherMap offers paid tiers:
- **Startup:** 100,000 calls/day - $40/month
- **Developer:** 1M calls/day - $150/month

For this application, the free tier should be sufficient for many months of usage.

---

## Future Enhancements (Optional)

Consider adding:
1. **Hourly Forecast** - Show weather at event time specifically
2. **Weather Alerts** - Display severe weather warnings
3. **Historical Weather** - Compare to typical conditions
4. **Weather Filtering** - Filter events by good/bad weather
5. **Animated Radar** - Show precipitation movement over time
6. **Multiple Layers** - Toggle between precipitation, temperature, clouds, wind

---

## Files Modified

### New Files
- `assets/js/weather.js` - WeatherService class

### Modified Files
- `_layouts/default.html` - Added weather.js script and API key
- `_plugins/env_vars.rb` - Added OpenWeatherMap API key config
- `_config.yml` - Added weather configuration section
- `env.example` - Added OPENWEATHERMAP_API_KEY
- `index.html` - Added weather toggle button and legend
- `assets/js/main.js` - Integrated weather into FoodTruckApp
- `_sass/_components.scss` - Added weather component styles

---

## Support & Resources

### OpenWeatherMap Documentation
- [API Documentation](https://openweathermap.org/api)
- [Weather Conditions Codes](https://openweathermap.org/weather-conditions)
- [Map Layers Guide](https://openweathermap.org/api/weathermaps)

### Internal Documentation
- See `frontend-prd.md` for overall frontend architecture
- Check browser console for debugging info
- Weather service logs all API calls with ☁️ and 🌤️ emojis

---

## Questions?

The weather overlay is fully implemented and ready to use! Just add your OpenWeatherMap API key to get started.

**Remember:** It may take up to 2 hours for a new API key to activate. If it doesn't work immediately, try again later.

