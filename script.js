/* ============================================
   CONFIGURATION
   Easy API and settings customization
   ============================================ */

const CONFIG = {
    // OpenWeatherMap API Configuration
    // Get your free API key at: https://openweathermap.org/api
    API_KEY: '17beed88e406bba660b063b07cecd621', // Replace with your API key
    API_BASE_URL: 'https://api.openweathermap.org/data/2.5',
    ICON_BASE_URL: 'https://openweathermap.org/img/wn',
    
    // Default Settings
    DEFAULT_CITY: 'London',
    UNITS: 'metric', // 'metric' for Celsius, 'imperial' for Fahrenheit
    SEARCH_DEBOUNCE: 500, // milliseconds
    
    // Feature Flags
    AUTO_DETECT_LOCATION: true,
    SHOW_UV_INDEX: true,
    SHOW_SUNRISE_SUNSET: true,
};

/* ============================================
   STATE MANAGEMENT
   ============================================ */

const state = {
    currentWeather: null,
    forecast: null,
    currentCity: null,
    searchTimeout: null,
    currentView: 'current'
};

/* ============================================
   DOM ELEMENTS
   ============================================ */

const elements = {
    searchInput: document.getElementById('searchInput'),
    locationBtn: document.getElementById('locationBtn'),
    suggestions: document.getElementById('suggestions'),
    loadingState: document.getElementById('loadingState'),
    errorState: document.getElementById('errorState'),
    weatherContent: document.getElementById('weatherContent'),
    retryBtn: document.getElementById('retryBtn'),
    
    // Current weather elements
    cityName: document.getElementById('cityName'),
    currentDate: document.getElementById('currentDate'),
    mainWeatherIcon: document.getElementById('mainWeatherIcon'),
    currentTemp: document.getElementById('currentTemp'),
    weatherCondition: document.getElementById('weatherCondition'),
    weatherDetail: document.getElementById('weatherDetail'),
    feelsLike: document.getElementById('feelsLike'),
    humidity: document.getElementById('humidity'),
    windSpeed: document.getElementById('windSpeed'),
    pressure: document.getElementById('pressure'),
    visibility: document.getElementById('visibility'),
    uvIndex: document.getElementById('uvIndex'),
    sunrise: document.getElementById('sunrise'),
    sunset: document.getElementById('sunset'),
    
    // Forecast elements
    hourlyForecast: document.getElementById('hourlyForecast'),
    dailyForecast: document.getElementById('dailyForecast'),
    
    // View panels
    currentView: document.getElementById('currentView'),
    hourlyView: document.getElementById('hourlyView'),
    dailyView: document.getElementById('dailyView'),
    
    // Navigation
    navBtns: document.querySelectorAll('.nav-btn')
};

/* ============================================
   INITIALIZATION
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

function initializeApp() {
    setupEventListeners();
    
    // Try to get user's location or load default city
    if (CONFIG.AUTO_DETECT_LOCATION) {
        getUserLocation();
    } else {
        getWeatherByCity(CONFIG.DEFAULT_CITY);
    }
}

/* ============================================
   EVENT LISTENERS
   ============================================ */

function setupEventListeners() {
    // Search input
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const city = e.target.value.trim();
            if (city) {
                getWeatherByCity(city);
                elements.suggestions.innerHTML = '';
            }
        }
    });
    
    // Location button
    elements.locationBtn.addEventListener('click', getUserLocation);
    
    // Retry button
    elements.retryBtn.addEventListener('click', () => {
        if (state.currentCity) {
            getWeatherByCity(state.currentCity);
        } else {
            getUserLocation();
        }
    });
    
    // Navigation buttons
    elements.navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            switchView(view);
        });
    });
    
    // Close suggestions when clicking outside
    document.addEventListener('click', (e) => {
        if (!elements.searchInput.contains(e.target) && !elements.suggestions.contains(e.target)) {
            elements.suggestions.innerHTML = '';
        }
    });
}

/* ============================================
   SEARCH FUNCTIONALITY
   ============================================ */

function handleSearchInput(e) {
    const query = e.target.value.trim();
    
    clearTimeout(state.searchTimeout);
    
    if (query.length < 2) {
        elements.suggestions.innerHTML = '';
        return;
    }
    
    state.searchTimeout = setTimeout(() => {
        searchCities(query);
    }, CONFIG.SEARCH_DEBOUNCE);
}

async function searchCities(query) {
    try {
        const response = await fetch(
            `${CONFIG.API_BASE_URL}/find?q=${encodeURIComponent(query)}&type=like&appid=${CONFIG.API_KEY}&limit=5`
        );
        
        if (!response.ok) throw new Error('Search failed');
        
        const data = await response.json();
        displaySuggestions(data.list || []);
    } catch (error) {
        console.error('Search error:', error);
    }
}

function displaySuggestions(cities) {
    if (cities.length === 0) {
        elements.suggestions.innerHTML = '<div class="suggestion-item"><span>No cities found</span></div>';
        return;
    }
    
    const html = cities.map(city => `
        <div class="suggestion-item" onclick="selectCity('${city.name}', '${city.sys.country}')">
            <strong>${city.name}</strong>
            <span>${city.sys.country}</span>
        </div>
    `).join('');
    
    elements.suggestions.innerHTML = html;
}

function selectCity(name, country) {
    elements.searchInput.value = `${name}, ${country}`;
    elements.suggestions.innerHTML = '';
    getWeatherByCity(name);
}

/* ============================================
   GEOLOCATION
   ============================================ */

function getUserLocation() {
    if (!navigator.geolocation) {
        showError('Geolocation not supported', 'Please search for a city manually');
        return;
    }
    
    showLoading();
    
    navigator.geolocation.getCurrentPosition(
        (position) => {
            const { latitude, longitude } = position.coords;
            getWeatherByCoordinates(latitude, longitude);
        },
        (error) => {
            console.error('Geolocation error:', error);
            showError('Location access denied', 'Please search for a city manually');
            // Fallback to default city
            setTimeout(() => getWeatherByCity(CONFIG.DEFAULT_CITY), 2000);
        }
    );
}

/* ============================================
   API CALLS
   ============================================ */

async function getWeatherByCity(city) {
    if (!CONFIG.API_KEY || CONFIG.API_KEY === 'YOUR_API_KEY_HERE') {
        showError('API Key Missing', 'Please add your OpenWeatherMap API key in script.js');
        return;
    }
    
    showLoading();
    state.currentCity = city;
    
    try {
        // Get current weather
        const weatherResponse = await fetch(
            `${CONFIG.API_BASE_URL}/weather?q=${encodeURIComponent(city)}&units=${CONFIG.UNITS}&appid=${CONFIG.API_KEY}`
        );
        
        if (!weatherResponse.ok) {
            if (weatherResponse.status === 404) {
                throw new Error('City not found');
            }
            throw new Error('Failed to fetch weather data');
        }
        
        const weatherData = await weatherResponse.json();
        
        // Get forecast
        const forecastResponse = await fetch(
            `${CONFIG.API_BASE_URL}/forecast?q=${encodeURIComponent(city)}&units=${CONFIG.UNITS}&appid=${CONFIG.API_KEY}`
        );
        
        if (!forecastResponse.ok) throw new Error('Failed to fetch forecast data');
        
        const forecastData = await forecastResponse.json();
        
        // Update state and display
        state.currentWeather = weatherData;
        state.forecast = forecastData;
        
        displayWeather(weatherData, forecastData);
        hideLoading();
        
    } catch (error) {
        console.error('Weather fetch error:', error);
        showError('Unable to fetch weather', error.message);
    }
}

async function getWeatherByCoordinates(lat, lon) {
    if (!CONFIG.API_KEY || CONFIG.API_KEY === 'YOUR_API_KEY_HERE') {
        showError('API Key Missing', 'Please add your OpenWeatherMap API key in script.js');
        return;
    }
    
    showLoading();
    
    try {
        // Get current weather
        const weatherResponse = await fetch(
            `${CONFIG.API_BASE_URL}/weather?lat=${lat}&lon=${lon}&units=${CONFIG.UNITS}&appid=${CONFIG.API_KEY}`
        );
        
        if (!weatherResponse.ok) throw new Error('Failed to fetch weather data');
        
        const weatherData = await weatherResponse.json();
        state.currentCity = weatherData.name;
        
        // Get forecast
        const forecastResponse = await fetch(
            `${CONFIG.API_BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=${CONFIG.UNITS}&appid=${CONFIG.API_KEY}`
        );
        
        if (!forecastResponse.ok) throw new Error('Failed to fetch forecast data');
        
        const forecastData = await forecastResponse.json();
        
        // Update state and display
        state.currentWeather = weatherData;
        state.forecast = forecastData;
        
        displayWeather(weatherData, forecastData);
        hideLoading();
        
    } catch (error) {
        console.error('Weather fetch error:', error);
        showError('Unable to fetch weather', error.message);
    }
}

/* ============================================
   DISPLAY FUNCTIONS
   ============================================ */

function displayWeather(weather, forecast) {
    // Update theme based on weather condition
    updateTheme(weather.weather[0].main.toLowerCase());
    
    // Display current weather
    displayCurrentWeather(weather);
    
    // Display forecasts
    displayHourlyForecast(forecast.list.slice(0, 8));
    displayDailyForecast(forecast.list);
    
    // Show weather content
    elements.weatherContent.classList.remove('hidden');
}

function displayCurrentWeather(weather) {
    const { name, sys, main, weather: weatherInfo, wind, visibility, clouds } = weather;
    
    // Location and date
    elements.cityName.textContent = `${name}, ${sys.country}`;
    elements.currentDate.textContent = formatDate(new Date());
    
    // Main weather
    const iconCode = weatherInfo[0].icon;
    elements.mainWeatherIcon.src = `${CONFIG.ICON_BASE_URL}/${iconCode}@4x.png`;
    elements.mainWeatherIcon.alt = weatherInfo[0].description;
    
    elements.currentTemp.textContent = Math.round(main.temp);
    elements.weatherCondition.textContent = capitalize(weatherInfo[0].description);
    elements.feelsLike.textContent = Math.round(main.feels_like);
    
    // Stats
    elements.humidity.textContent = `${main.humidity}%`;
    elements.windSpeed.textContent = `${Math.round(wind.speed * 3.6)} km/h`;
    elements.pressure.textContent = `${main.pressure} hPa`;
    elements.visibility.textContent = `${(visibility / 1000).toFixed(1)} km`;
    
    // Additional info
    if (CONFIG.SHOW_UV_INDEX) {
        // UV index would require additional API call to One Call API
        elements.uvIndex.textContent = 'N/A';
    }
    
    if (CONFIG.SHOW_SUNRISE_SUNSET) {
        elements.sunrise.textContent = formatTime(new Date(sys.sunrise * 1000));
        elements.sunset.textContent = formatTime(new Date(sys.sunset * 1000));
    }
}

function displayHourlyForecast(hourlyData) {
    const html = hourlyData.map((hour, index) => {
        const date = new Date(hour.dt * 1000);
        const temp = Math.round(hour.main.temp);
        const icon = hour.weather[0].icon;
        const condition = hour.weather[0].main;
        
        return `
            <div class="hourly-card" style="animation-delay: ${index * 0.05}s">
                <div class="hourly-time">${formatTime(date)}</div>
                <div class="hourly-icon">
                    <img src="${CONFIG.ICON_BASE_URL}/${icon}@2x.png" alt="${condition}">
                </div>
                <div class="hourly-temp">${temp}°</div>
                <div class="hourly-condition">${condition}</div>
            </div>
        `;
    }).join('');
    
    elements.hourlyForecast.innerHTML = html;
}

function displayDailyForecast(forecastList) {
    // Group by day and get daily stats
    const dailyData = {};
    
    forecastList.forEach(item => {
        const date = new Date(item.dt * 1000);
        const day = date.toDateString();
        
        if (!dailyData[day]) {
            dailyData[day] = {
                date: date,
                temps: [],
                conditions: [],
                icons: []
            };
        }
        
        dailyData[day].temps.push(item.main.temp);
        dailyData[day].conditions.push(item.weather[0].main);
        dailyData[day].icons.push(item.weather[0].icon);
    });
    
    // Convert to array and get first 7 days
    const dailyArray = Object.values(dailyData).slice(0, 7);
    
    const html = dailyArray.map((day, index) => {
        const maxTemp = Math.round(Math.max(...day.temps));
        const minTemp = Math.round(Math.min(...day.temps));
        const mostCommonCondition = getMostCommon(day.conditions);
        const mostCommonIcon = getMostCommon(day.icons);
        
        return `
            <div class="daily-card" style="animation-delay: ${index * 0.05}s">
                <div class="daily-date">
                    <div class="daily-day">${formatDay(day.date)}</div>
                    <div class="daily-full-date">${formatDateShort(day.date)}</div>
                </div>
                <div class="daily-icon">
                    <img src="${CONFIG.ICON_BASE_URL}/${mostCommonIcon}@2x.png" alt="${mostCommonCondition}">
                </div>
                <div class="daily-condition">${mostCommonCondition}</div>
                <div class="daily-temps">
                    <span class="daily-temp-max">${maxTemp}°</span>
                    <span class="daily-temp-min">${minTemp}°</span>
                </div>
            </div>
        `;
    }).join('');
    
    elements.dailyForecast.innerHTML = html;
}

/* ============================================
   UI STATE MANAGEMENT
   ============================================ */

function showLoading() {
    elements.loadingState.classList.remove('hidden');
    elements.errorState.classList.add('hidden');
    elements.weatherContent.classList.add('hidden');
}

function hideLoading() {
    elements.loadingState.classList.add('hidden');
}

function showError(title, message) {
    elements.errorState.classList.remove('hidden');
    elements.loadingState.classList.add('hidden');
    elements.weatherContent.classList.add('hidden');
    
    document.getElementById('errorTitle').textContent = title;
    document.getElementById('errorMessage').textContent = message;
}

function switchView(view) {
    // Update navigation
    elements.navBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === view);
    });
    
    // Update view panels
    document.querySelectorAll('.view-panel').forEach(panel => {
        panel.classList.remove('active');
    });
    
    const viewMap = {
        'current': elements.currentView,
        'hourly': elements.hourlyView,
        'daily': elements.dailyView
    };
    
    if (viewMap[view]) {
        viewMap[view].classList.add('active');
    }
    
    state.currentView = view;
}

function updateTheme(weatherCondition) {
    // Map weather conditions to themes
    const themeMap = {
        'clear': 'clear',
        'clouds': 'clouds',
        'rain': 'rain',
        'drizzle': 'drizzle',
        'thunderstorm': 'thunderstorm',
        'snow': 'snow',
        'mist': 'mist',
        'fog': 'fog',
        'haze': 'haze',
        'smoke': 'mist',
        'dust': 'mist',
        'sand': 'mist',
        'ash': 'mist',
        'squall': 'thunderstorm',
        'tornado': 'thunderstorm'
    };
    
    const theme = themeMap[weatherCondition] || 'clear';
    document.body.setAttribute('data-weather', theme);
}

/* ============================================
   UTILITY FUNCTIONS
   ============================================ */

function formatDate(date) {
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    };
    return date.toLocaleDateString('en-US', options);
}

function formatDateShort(date) {
    const options = { month: 'short', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

function formatDay(date) {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    if (date.toDateString() === today.toDateString()) {
        return 'Today';
    } else if (date.toDateString() === tomorrow.toDateString()) {
        return 'Tomorrow';
    } else {
        return date.toLocaleDateString('en-US', { weekday: 'long' });
    }
}

function formatTime(date) {
    return date.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true 
    });
}

function capitalize(str) {
    return str.split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

function getMostCommon(arr) {
    const counts = {};
    let maxCount = 0;
    let mostCommon = arr[0];
    
    arr.forEach(item => {
        counts[item] = (counts[item] || 0) + 1;
        if (counts[item] > maxCount) {
            maxCount = counts[item];
            mostCommon = item;
        }
    });
    
    return mostCommon;
}

/* ============================================
   ERROR HANDLING
   ============================================ */

window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
});

/* ============================================
   EXPORT FOR TESTING (Optional)
   ============================================ */

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        CONFIG,
        formatDate,
        formatTime,
        capitalize,
        getMostCommon
    };
}
