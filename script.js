// API Key for OpenWeatherMap
const API_KEY = 'dfb69c1b90a47ff64a593f48dd9d5baf';
const CACHE_EXPIRATION = 5 * 60 * 1000; // 5 minutes in milliseconds

// DOM Elements
const weatherCards = document.getElementById('weather-cards');
const citySearch = document.getElementById('citySearch');
const addCityBtn = document.getElementById('addCity');

// Cache object to store weather data
const weatherCache = JSON.parse(localStorage.getItem('weatherCache')) || {};

// Fetch weather data from API
async function fetchWeatherData(cityCode, cityName) {
    const cacheKey = `${cityCode}_${cityName}`;
    const cachedData = weatherCache[cacheKey];
    
    // Check if cached data exists and is not expired
    if (cachedData && (Date.now() - cachedData.timestamp < CACHE_EXPIRATION)) {
        console.log(`Using cached data for ${cityName}`);
        return cachedData.data;
    }
    
    try {
        const response = await fetch(
            `https://api.openweathermap.org/data/2.5/weather?id=${cityCode}&appid=${API_KEY}&units=metric`
        );
        
        if (!response.ok) {
            throw new Error('Failed to fetch weather data');
        }
        
        const data = await response.json();
        
        // Update cache
        weatherCache[cacheKey] = {
            data,
            timestamp: Date.now()
        };
        
        // Save to localStorage
        localStorage.setItem('weatherCache', JSON.stringify(weatherCache));
        
        return data;
    } catch (error) {
        console.error('Error fetching weather data:', error);
        return null;
    }
}

// Create weather card HTML
function createWeatherCard(weatherData) {
    if (!weatherData) return '';
    
    const { name, sys, main, weather, wind, visibility, dt, timezone } = weatherData;
    const weatherCondition = weather[0].main.toLowerCase();
    const iconCode = weather[0].icon;
    
    // Convert Unix timestamp to local time
    const localTime = new Date((dt + timezone) * 1000);
    const timeString = localTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
    
    const dateString = localTime.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    // Convert sunrise and sunset times to local time
    const sunrise = new Date((sys.sunrise + timezone) * 1000).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
    
    const sunset = new Date((sys.sunset + timezone) * 1000).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
    
    return `
        <div class="weather-card ${weatherCondition}">
            <div class="weather-header">
                <div>
                    <div class="city-name">${name}, ${sys.country}</div>
                    <div class="date-time">${timeString}, ${dateString}</div>
                </div>
                <div class="weather-icon">
                    <img src="https://openweathermap.org/img/wn/${iconCode}@2x.png" alt="${weather[0].description}">
                    <div>${weather[0].description}</div>
                </div>
            </div>
            
            <div class="weather-main">
                <div class="temp">${Math.round(main.temp)}°C</div>
                <div>Feels like: ${Math.round(main.feels_like)}°C</div>
                <div>Min: ${Math.round(main.temp_min)}°C | Max: ${Math.round(main.temp_max)}°C</div>
            </div>
            
            <div class="weather-details">
                <div class="detail">
                    <i class="fas fa-tachometer-alt"></i>
                    <span>${main.pressure} hPa</span>
                </div>
                <div class="detail">
                    <i class="fas fa-tint"></i>
                    <span>${main.humidity}%</span>
                </div>
                <div class="detail">
                    <i class="fas fa-wind"></i>
                    <span>${wind.speed} m/s at ${wind.deg}°</span>
                </div>
                <div class="detail">
                    <i class="fas fa-eye"></i>
                    <span>${(visibility / 1000).toFixed(1)} km</span>
                </div>
                <div class="detail">
                    <i class="fas fa-sun"></i>
                    <span>${sunrise}</span>
                </div>
                <div class="detail">
                    <i class="fas fa-moon"></i>
                    <span>${sunset}</span>
                </div>
            </div>
        </div>
    `;
}

// Load initial cities from cities.json
async function loadInitialCities() {
    try {
        const response = await fetch('cities.json');
        if (!response.ok) {
            throw new Error('Failed to load cities data');
        }
        
        const data = await response.json();
        const cities = data[0].List;
        
        // Fetch weather data for each city
        const weatherPromises = cities.map(city => 
            fetchWeatherData(city.CityCode, city.CityName)
        );
        
        const weatherDataArray = await Promise.all(weatherPromises);
        
        // Clear loading message
        weatherCards.innerHTML = '';
        
        // Create and append weather cards
        weatherDataArray.forEach(weatherData => {
            if (weatherData) {
                const cardHTML = createWeatherCard(weatherData);
                weatherCards.insertAdjacentHTML('beforeend', cardHTML);
            }
        });
    } catch (error) {
        console.error('Error loading initial cities:', error);
        weatherCards.innerHTML = '<p>Error loading weather data. Please try again later.</p>';
    }
}

// Search functionality
addCityBtn.addEventListener('click', async () => {
    const searchTerm = citySearch.value.trim();
    if (!searchTerm) return;
    
    try {
        // First, try to find the city in our local JSON
        const response = await fetch('cities.json');
        const data = await response.json();
        const cities = data[0].List;
        
        const foundCity = cities.find(city => 
            city.CityName.toLowerCase() === searchTerm.toLowerCase()
        );
        
        if (foundCity) {
            const weatherData = await fetchWeatherData(foundCity.CityCode, foundCity.CityName);
            if (weatherData) {
                const cardHTML = createWeatherCard(weatherData);
                weatherCards.insertAdjacentHTML('afterbegin', cardHTML);
                citySearch.value = '';
            }
        } else {
            alert('City not found in our database.');
        }
    } catch (error) {
        console.error('Error searching for city:', error);
        alert('Error searching for city. Please try again.');
    }
});

// Allow searching with Enter key
citySearch.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        addCityBtn.click();
    }
});

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    loadInitialCities();
    
    // Clear old cache entries on app start
    const now = Date.now();
    Object.keys(weatherCache).forEach(key => {
        if (now - weatherCache[key].timestamp > CACHE_EXPIRATION) {
            delete weatherCache[key];
        }
    });
    localStorage.setItem('weatherCache', JSON.stringify(weatherCache));
});
