// ==========================================
// TRIPWISE - COMPLETE APPLICATION
// Vanilla JavaScript | Open-Meteo | Frankfurter
// ==========================================


// 1. CENTRAL APPLICATION STATE

const state = {
    currentView: "dashboard",
    selectedDestination: null,
    weather: null,
    trips: [],
    activeTripId: null,
    activities: [],
    budget: 0,
    favourites: [],
    theme: "light",
    filters: {
        date: "",
        category: "all",
        sort: "ascending"
    }
};

const STORAGE_KEYS = {
    trips: "tripwise_trips",
    favourites: "tripwise_favourites",
    theme: "tripwise_theme",
    activeTrip: "tripwise_active_trip"
};


// 2. DOM HELPERS

const $ = id => document.getElementById(id);

function show(element) {
    if (element) {
        element.classList.remove("hidden");
        element.classList.add("open");
    }
}

function hide(element) {
    if (element) element.classList.add("hidden");
}

function setText(element, value) {
    if (element) element.textContent = value;
}

function showMessage(element, message) {
    if (!element) return;
    element.textContent = message;
    show(element);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function makeId() {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatMoney(amount) {
    return `₹${Number(amount || 0).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    })}`;
}

function formatDate(date) {
    if (!date) return "";
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function showToast(message) {
    const container = $("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => toast.remove(), 3000);
}


// 3. LOCAL STORAGE


function readStorage(key, fallback) {
    try {
        const saved = localStorage.getItem(key);

        if (saved === null) {
            return fallback;
        }

        try {
            return JSON.parse(saved);
        } catch (error) {
            return saved;
        }

    } catch (error) {
        console.error(`Could not read ${key}:`, error);
        return fallback;
    }
}


function saveTrips() {
    localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify(state.trips));
}

function saveFavourites() {
    localStorage.setItem(
        STORAGE_KEYS.favourites,
        JSON.stringify(state.favourites)
    );
}

function saveTheme() {
    localStorage.setItem(STORAGE_KEYS.theme, state.theme);
}

function saveActiveTrip() {
    localStorage.setItem(
        STORAGE_KEYS.activeTrip,
        JSON.stringify(state.activeTripId)
    );
}

function loadStoredData() {
    const trips = readStorage(STORAGE_KEYS.trips, []);
    const favourites = readStorage(STORAGE_KEYS.favourites, []);
    const theme = readStorage(STORAGE_KEYS.theme, "light");
    const activeTripId = readStorage(STORAGE_KEYS.activeTrip, null);

    state.trips = Array.isArray(trips) ? trips : [];
    state.favourites = Array.isArray(favourites) ? favourites : [];
    state.theme = theme === "dark" ? "dark" : "light";
    state.activeTripId = activeTripId;

    if (state.activeTripId) {
        const activeTrip = state.trips.find(
            trip => trip.id === state.activeTripId
        );

        if (activeTrip) {
            state.activities = Array.isArray(activeTrip.activities)
                ? activeTrip.activities
                : [];
            state.budget = Number(activeTrip.budget) || 0;

            if (activeTrip.destinations?.length) {
                state.selectedDestination = activeTrip.destinations[0];
            }
        } else {
            state.activeTripId = null;
        }
    }

    applyTheme();
}


// 4. NAVIGATION

function changeView(viewName) {
    document.querySelectorAll(".view").forEach(view => {
        hide(view);
        view.classList.remove("active");
    });

    const selectedView = $(viewName);

    if (selectedView) {
        show(selectedView);
        selectedView.classList.add("active");
    }

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.view === viewName
        );
    });

    state.currentView = viewName;

    if (viewName === "saved") renderSavedTrips();
    if (viewName === "itinerary") renderItinerary();
    if (viewName === "dashboard") renderDashboardActivities();
}

$("mainNavigation")?.addEventListener("click", event => {
    const button = event.target.closest(".nav-btn");
    if (button) changeView(button.dataset.view);
});

$("headerSavedTripsBtn")?.addEventListener("click", () => {
    changeView("saved");
});

$("headerCompareBtn")?.addEventListener("click", () => {
    changeView("compare");
});


// 5. DESTINATION SEARCH

async function searchDestinations(
    query,
    resultContainer,
    loadingElement,
    errorElement,
    emptyElement
) {
    query = query.trim();

    if (query.length < 2) {
        showMessage(errorElement, "Enter at least 2 characters.");
        return;
    }

    hide(errorElement);
    hide(emptyElement);
    resultContainer.innerHTML = "";
    show(loadingElement);

    try {
        const url =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Unable to search destinations.");
        }

        const data = await response.json();
        hide(loadingElement);

        if (!data.results || data.results.length === 0) {
            show(emptyElement);
            return;
        }

        data.results.forEach(place => {
            const card = document.createElement("div");
            card.className = "search-result-card";

            const region = place.admin1 ? `, ${place.admin1}` : "";

            card.innerHTML = `
                <h3>${escapeHTML(place.name)}</h3>
                <p>${escapeHTML(place.country || "")}${escapeHTML(region)}</p>
                <button type="button" class="select-destination-btn">
                    Explore Destination
                </button>
            `;

            card.querySelector("button").addEventListener("click", () => {
                selectDestination(place);
            });

            resultContainer.appendChild(card);
        });
    } catch (error) {
        hide(loadingElement);
        showMessage(errorElement, error.message);
    }
}

$("searchForm")?.addEventListener("submit", event => {
    event.preventDefault();
    searchDestinations(
        $("destinationInput").value,
        $("searchResults"),
        $("searchLoading"),
        $("searchError"),
        $("searchEmpty")
    );
});

$("globalSearchForm")?.addEventListener("submit", event => {
    event.preventDefault();
    changeView("dashboard");
    $("destinationInput").value = $("globalSearchInput").value;
    $("searchForm").dispatchEvent(
        new Event("submit", { cancelable: true })
    );
});

$("exploreSearchForm")?.addEventListener("submit", event => {
    event.preventDefault();
    searchDestinations(
        $("exploreInput").value,
        $("exploreResults"),
        $("exploreLoading"),
        $("exploreError"),
        $("exploreEmpty")
    );
});

let searchTimer;

$("destinationInput")?.addEventListener("input", () => {
    clearTimeout(searchTimer);
    const query = $("destinationInput").value.trim();

    if (query.length < 2) {
        $("searchResults").innerHTML = "";
        hide($("searchEmpty"));
        hide($("searchError"));
        return;
    }

    searchTimer = setTimeout(() => {
        searchDestinations(
            query,
            $("searchResults"),
            $("searchLoading"),
            $("searchError"),
            $("searchEmpty")
        );
    }, 600);
});


// 6. DESTINATION SELECTION AND DETAILS

async function selectDestination(place) {
    state.selectedDestination = place;

    setText(
        $("selectedDestinationIndicator"),
        `${place.name}, ${place.country || ""}`
    );

    setText($("destinationName"), place.name);
    setText(
        $("destinationCountry"),
        `${place.admin1 ? place.admin1 + ", " : ""}${place.country || ""}`
    );

    show($("destinationSection"));

    $("destinationDetails").innerHTML = `
        <p><strong>Latitude:</strong> ${place.latitude}</p>
        <p><strong>Longitude:</strong> ${place.longitude}</p>
        <p><strong>Population:</strong> ${
            place.population
                ? Number(place.population).toLocaleString()
                : "Not available"
        }</p>
    `;

    $("destinationInfo").innerHTML = `
        <div class="info-card">
            <h3>Country</h3>
            <p>${escapeHTML(place.country || "Unknown")}</p>
        </div>
        <div class="info-card">
            <h3>Timezone</h3>
            <p>${escapeHTML(place.timezone || "Unknown")}</p>
        </div>
        <div class="info-card">
            <h3>Latitude</h3>
            <p>${place.latitude}</p>
        </div>
        <div class="info-card">
            <h3>Longitude</h3>
            <p>${place.longitude}</p>
        </div>
    `;

    $("searchResults").innerHTML = "";
    if ($("exploreResults")) $("exploreResults").innerHTML = "";

    updateFavouriteButton();
    startLocalClock(place);

    await loadWeather(place);
}

let clockInterval;

function startLocalClock(place) {
    clearInterval(clockInterval);

    function updateClock() {
        try {
            const time = new Date().toLocaleTimeString("en-IN", {
                timeZone: place.timezone,
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            });
            setText($("localTime"), time);
        } catch {
            setText($("localTime"), "Unavailable");
        }
    }

    updateClock();
    clockInterval = setInterval(updateClock, 1000);
}


// 7. WEATHER

function getWeatherDescription(code) {
    const codes = {
        0: "Clear sky",
        1: "Mainly clear",
        2: "Partly cloudy",
        3: "Overcast",
        45: "Fog",
        48: "Depositing rime fog",
        51: "Light drizzle",
        53: "Moderate drizzle",
        55: "Dense drizzle",
        61: "Slight rain",
        63: "Moderate rain",
        65: "Heavy rain",
        71: "Slight snow",
        73: "Moderate snow",
        75: "Heavy snow",
        80: "Rain showers",
        81: "Moderate rain showers",
        82: "Violent rain showers",
        95: "Thunderstorm",
        96: "Thunderstorm with hail",
        99: "Heavy thunderstorm with hail"
    };

    return codes[code] || "Unknown weather";
}

async function loadWeather(place) {
    show($("weatherLoading"));
    show($("forecastLoading"));
    hide($("weatherError"));
    hide($("forecastError"));
    hide($("retryWeatherBtn"));
    hide($("retryForecastBtn"));

    try {
        const url =
            `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&forecast_days=7&timezone=auto`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Weather data could not be loaded.");
        }

        const data = await response.json();
        state.weather = data;

        hide($("weatherLoading"));
        hide($("forecastLoading"));

        renderCurrentWeather(data);
        renderForecast(data);
        setText($("destinationTimezone"), data.timezone);
    } catch (error) {
        hide($("weatherLoading"));
        hide($("forecastLoading"));
        showMessage($("weatherError"), error.message);
        showMessage($("forecastError"), error.message);
        show($("retryWeatherBtn"));
        show($("retryForecastBtn"));
    }
}

function renderCurrentWeather(data) {
    const current = data.current;

    $("weatherCard").innerHTML = `
        <div class="weather-main">
            <h2>${current.temperature_2m}°C</h2>
            <h3>${getWeatherDescription(current.weather_code)}</h3>
            <p>Feels like ${current.apparent_temperature}°C</p>
        </div>
        <div class="weather-details">
            <p>💧 Humidity: ${current.relative_humidity_2m}%</p>
            <p>💨 Wind: ${current.wind_speed_10m} km/h</p>
            <p>🌧 Precipitation: ${current.precipitation} mm</p>
        </div>
    `;
}

function renderForecast(data) {
    const daily = data.daily;
    $("forecastContainer").innerHTML = "";

    daily.time.forEach((date, index) => {
        const card = document.createElement("div");
        card.className = "forecast-card";

        card.innerHTML = `
            <h3>${formatDate(date)}</h3>
            <p>${getWeatherDescription(daily.weather_code[index])}</p>
            <h2>${daily.temperature_2m_max[index]}°C</h2>
            <p>Low: ${daily.temperature_2m_min[index]}°C</p>
            <p>🌧 Rain: ${daily.precipitation_probability_max[index] ?? "N/A"}%</p>
            <p>🌅 ${daily.sunrise[index].split("T")[1]}</p>
            <p>🌇 ${daily.sunset[index].split("T")[1]}</p>
        `;

        $("forecastContainer").appendChild(card);
    });
}

$("retryWeatherBtn")?.addEventListener("click", () => {
    if (state.selectedDestination) loadWeather(state.selectedDestination);
});

$("retryForecastBtn")?.addEventListener("click", () => {
    if (state.selectedDestination) loadWeather(state.selectedDestination);
});

$("destinationRefreshBtn")?.addEventListener("click", () => {
    if (state.selectedDestination) {
        loadWeather(state.selectedDestination);
        showToast("Refreshing destination data...");
    }
});

$("refreshBtn")?.addEventListener("click", () => {
    if (state.selectedDestination) {
        loadWeather(state.selectedDestination);
        showToast("Refreshing weather...");
    } else {
        showToast("Select a destination first.");
    }
});


// 8. CURRENCY CONVERTER

async function convertCurrency(amount, from, to) {
    const url =
        `https://api.frankfurter.dev/v1/latest?from=${from}&to=${to}`;

    const response = await fetch(url);
    if (!response.ok) throw new Error("Currency conversion failed.");

    const data = await response.json();

    return {
        result: amount * data.rates[to],
        rate: data.rates[to],
        date: data.date
    };
}

$("currencyForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const amount = Number($("currencyAmount").value);
    const from = $("fromCurrency").value;
    const to = $("toCurrency").value;

    hide($("currencyError"));
    setText($("currencyResult"), "");
    setText($("exchangeRate"), "");
    setText($("currencyLastUpdated"), "");

    if (!Number.isFinite(amount) || amount <= 0) {
        showMessage($("currencyError"), "Enter an amount greater than zero.");
        return;
    }

    if (from === to) {
        showMessage($("currencyError"), "Choose two different currencies.");
        return;
    }

    show($("currencyLoading"));
    $("convertBtn").disabled = true;

    try {
        const result = await convertCurrency(amount, from, to);

        setText(
            $("currencyResult"),
            `${amount.toLocaleString()} ${from} = ${result.result.toFixed(2)} ${to}`
        );

        setText(
            $("exchangeRate"),
            `1 ${from} = ${result.rate} ${to}`
        );

        setText($("currencyLastUpdated"), `Rate date: ${result.date}`);
    } catch (error) {
        showMessage($("currencyError"), error.message);
    } finally {
        hide($("currencyLoading"));
        $("convertBtn").disabled = false;
    }
});

$("swapCurrencyBtn")?.addEventListener("click", () => {
    const from = $("fromCurrency");
    const to = $("toCurrency");
    const oldFrom = from.value;
    from.value = to.value;
    to.value = oldFrom;
});


// 9. FAVOURITES

function isFavourite(place) {
    return state.favourites.some(item =>
        item.latitude === place.latitude &&
        item.longitude === place.longitude
    );
}

function toggleFavourite() {
    const place = state.selectedDestination;

    if (!place) {
        showToast("Select a destination first.");
        return;
    }

    if (isFavourite(place)) {
        state.favourites = state.favourites.filter(item =>
            !(item.latitude === place.latitude &&
              item.longitude === place.longitude)
        );
        showToast("Removed from favourites.");
    } else {
        state.favourites.push(place);
        showToast("Added to favourites.");
    }

    saveFavourites();
    renderFavourites();
    updateFavouriteButton();
}

function updateFavouriteButton() {
    if (!state.selectedDestination) return;

    $("favouriteBtn").textContent = isFavourite(state.selectedDestination)
        ? "♥ Remove Favourite"
        : "♡ Favourite";
}

function renderFavourites() {
    const container = $("favouritesContainer");
    container.innerHTML = "";
    hide($("favouritesEmpty"));

    if (state.favourites.length === 0) {
        show($("favouritesEmpty"));
        return;
    }

    state.favourites.forEach(place => {
        const card = document.createElement("div");
        card.className = "favourite-card";

        const title = document.createElement("h3");
        title.textContent = place.name;

        const country = document.createElement("p");
        country.textContent = place.country || "";

        const explore = document.createElement("button");
        explore.textContent = "Explore";
        explore.type = "button";
        explore.addEventListener("click", () => {
            changeView("dashboard");
            selectDestination(place);
        });

        card.append(title, country, explore);
        container.appendChild(card);
    });
}

$("favouriteBtn")?.addEventListener("click", toggleFavourite);


// 10. ACTIVITY MODAL

function openActivityModal(activity = null) {
    $("activityForm").reset();
    $("activityError").textContent = "";
    hide($("activityError"));

    if (activity) {
        $("modalTitle").textContent = "Edit Activity";
        $("activityId").value = activity.id;
        $("activityTitle").value = activity.title;
        $("activityLocation").value = activity.location;
        $("activityDate").value = activity.date;
        $("startTime").value = activity.startTime;
        $("endTime").value = activity.endTime;
        $("activityCategory").value = activity.category;
        $("activityCost").value = activity.cost;
        $("activityNotes").value = activity.notes || "";
    } else {
        $("modalTitle").textContent = "Add Activity";
        $("activityId").value = "";
        $("activityCost").value = 0;

        const today = new Date().toISOString().split("T")[0];
        $("activityDate").value = today;
    }

    show($("activityModal"));
}

function closeActivityModal() {
    hide($("activityModal"));
}

$("addActivityBtn")?.addEventListener("click", () => openActivityModal());
$("itineraryAddBtn")?.addEventListener("click", () => openActivityModal());
$("closeModalBtn")?.addEventListener("click", closeActivityModal);

$("activityModal")?.addEventListener("click", event => {
    if (event.target === $("activityModal")) closeActivityModal();
});


// 11. ACTIVITY VALIDATION AND OVERLAP DETECTION

function validateActivity(activity) {
    if (!activity.title.trim()) return "Activity title is required.";
    if (!activity.location.trim()) return "Location is required.";
    if (!activity.date) return "Date is required.";
    if (!activity.startTime || !activity.endTime) {
        return "Start and end times are required.";
    }
    if (activity.endTime <= activity.startTime) {
        return "End time must be after start time.";
    }
    if (!Number.isFinite(activity.cost) || activity.cost < 0) {
        return "Cost cannot be negative.";
    }

    return "";
}

function findOverlap(newActivity) {
    return state.activities.find(existing => {
        if (existing.id === newActivity.id) return false;
        if (existing.date !== newActivity.date) return false;

        return (
            newActivity.startTime < existing.endTime &&
            newActivity.endTime > existing.startTime
        );
    });
}


// 12. ADD AND EDIT ACTIVITIES

$("activityForm")?.addEventListener("submit", event => {
    event.preventDefault();

    const activity = {
        id: $("activityId").value || makeId(),
        title: $("activityTitle").value.trim(),
        location: $("activityLocation").value.trim(),
        date: $("activityDate").value,
        startTime: $("startTime").value,
        endTime: $("endTime").value,
        category: $("activityCategory").value,
        cost: Number($("activityCost").value || 0),
        notes: $("activityNotes").value.trim()
    };

    const error = validateActivity(activity);

    if (error) {
        showMessage($("activityError"), error);
        return;
    }

    const conflict = findOverlap(activity);

    if (conflict) {
        showMessage(
            $("activityError"),
            `This overlaps with "${conflict.title}" (${conflict.startTime}–${conflict.endTime}).`
        );
        return;
    }

    const existingIndex = state.activities.findIndex(
        item => item.id === activity.id
    );

    if (existingIndex >= 0) {
        state.activities[existingIndex] = activity;
        showToast("Activity updated.");
    } else {
        state.activities.push(activity);
        showToast("Activity added.");
    }

    saveActiveTripData();
    renderItinerary();
    renderDashboardActivities();
    renderBudget();
    closeActivityModal();
});

function editActivity(id) {
    const activity = state.activities.find(item => item.id === id);
    if (activity) openActivityModal(activity);
}

function deleteActivity(id) {
    const confirmed = confirm("Delete this activity?");
    if (!confirmed) return;

    state.activities = state.activities.filter(item => item.id !== id);

    saveActiveTripData();
    renderItinerary();
    renderDashboardActivities();
    renderBudget();
    showToast("Activity deleted.");
}

function viewActivity(id) {
    const activity = state.activities.find(item => item.id === id);
    if (!activity) return;

    $("activityDetailsContent").innerHTML = `
        <h3>${escapeHTML(activity.title)}</h3>
        <p><strong>Location:</strong> ${escapeHTML(activity.location)}</p>
        <p><strong>Date:</strong> ${formatDate(activity.date)}</p>
        <p><strong>Time:</strong> ${activity.startTime} - ${activity.endTime}</p>
        <p><strong>Category:</strong> ${escapeHTML(activity.category)}</p>
        <p><strong>Estimated cost:</strong> ${formatMoney(activity.cost)}</p>
        <p><strong>Notes:</strong> ${escapeHTML(activity.notes || "None")}</p>
    `;

    show($("activityDetailsModal"));
}

$("closeDetailsModalBtn")?.addEventListener("click", () => {
    hide($("activityDetailsModal"));
});

$("activityDetailsModal")?.addEventListener("click", event => {
    if (event.target === $("activityDetailsModal")) {
        hide($("activityDetailsModal"));
    }
});


// 13. ITINERARY FILTERING AND RENDERING

function getFilteredActivities() {
    let activities = [...state.activities];

    if (state.filters.date) {
        activities = activities.filter(
            item => item.date === state.filters.date
        );
    }

    if (state.filters.category !== "all") {
        activities = activities.filter(
            item => item.category === state.filters.category
        );
    }

    activities.sort((a, b) => {
        const first = `${a.date}T${a.startTime}`;
        const second = `${b.date}T${b.startTime}`;

        return state.filters.sort === "ascending"
            ? first.localeCompare(second)
            : second.localeCompare(first);
    });

    return activities;
}

function renderItinerary() {
    const container = $("itineraryContainer");
    if (!container) return;

    container.innerHTML = "";

    const activities = getFilteredActivities();

    setText($("activityCount"), `${activities.length} activities`);
    setText(
        $("dailyCost"),
        `Total displayed cost: ${formatMoney(
            activities.reduce((sum, item) => sum + item.cost, 0)
        )}`
    );

    hide($("itineraryEmpty"));

    if (activities.length === 0) {
        show($("itineraryEmpty"));
        return;
    }

    const groups = {};

    activities.forEach(activity => {
        if (!groups[activity.date]) groups[activity.date] = [];
        groups[activity.date].push(activity);
    });

    Object.keys(groups).sort().forEach(date => {
        const section = document.createElement("section");
        section.className = "itinerary-day";

        const heading = document.createElement("h2");
        heading.textContent = formatDate(date);
        section.appendChild(heading);

        groups[date].forEach(activity => {
            section.appendChild(createActivityCard(activity));
        });

        container.appendChild(section);
    });
}

function createActivityCard(activity) {
    const card = document.createElement("article");
    card.className = "activity-card";

    card.innerHTML = `
        <div class="activity-card-info">
            <h3>${escapeHTML(activity.title)}</h3>
            <p>📍 ${escapeHTML(activity.location)}</p>
            <p>🕒 ${activity.startTime} - ${activity.endTime}</p>
            <p>🏷 ${escapeHTML(activity.category)}</p>
            <p>💰 ${formatMoney(activity.cost)}</p>
        </div>
        <div class="activity-card-actions">
            <button type="button" data-action="view">View</button>
            <button type="button" data-action="edit">Edit</button>
            <button type="button" data-action="delete">Delete</button>
        </div>
    `;

    card.querySelectorAll("button").forEach(button => {
        button.addEventListener("click", () => {
            const action = button.dataset.action;

            if (action === "view") viewActivity(activity.id);
            if (action === "edit") editActivity(activity.id);
            if (action === "delete") deleteActivity(activity.id);
        });
    });

    return card;
}

$("activityDateFilter")?.addEventListener("change", event => {
    state.filters.date = event.target.value;
    renderItinerary();
});

$("categoryFilter")?.addEventListener("change", event => {
    state.filters.category = event.target.value;
    renderItinerary();
});

$("sortActivities")?.addEventListener("change", event => {
    state.filters.sort = event.target.value;
    renderItinerary();
});

$("clearFiltersBtn")?.addEventListener("click", () => {
    state.filters.date = "";
    state.filters.category = "all";
    state.filters.sort = "ascending";

    $("activityDateFilter").value = "";
    $("categoryFilter").value = "all";
    $("sortActivities").value = "ascending";

    renderItinerary();
});

$("printItineraryBtn")?.addEventListener("click", () => window.print());

function renderDashboardActivities() {
    const container = $("upcomingActivities");
    if (!container) return;

    container.innerHTML = "";
    hide($("upcomingEmpty"));

    const upcoming = [...state.activities]
        .sort((a, b) =>
            `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`)
        )
        .slice(0, 5);

    if (upcoming.length === 0) {
        show($("upcomingEmpty"));
        return;
    }

    upcoming.forEach(activity => {
        const card = document.createElement("div");
        card.className = "activity-card";
        card.innerHTML = `
            <h3>${escapeHTML(activity.title)}</h3>
            <p>${formatDate(activity.date)} · ${activity.startTime}</p>
            <p>${escapeHTML(activity.location)}</p>
        `;
        container.appendChild(card);
    });
}


// 14. BUDGET MANAGEMENT

$("budgetForm")?.addEventListener("submit", event => {
    event.preventDefault();

    const budget = Number($("totalBudget").value);

    if (!Number.isFinite(budget) || budget <= 0) {
        showToast("Enter a valid budget greater than zero.");
        return;
    }

    state.budget = budget;
    saveActiveTripData();
    renderBudget();
    showToast("Budget saved.");
});

function renderBudget() {
    const spent = state.activities.reduce(
        (sum, activity) => sum + Number(activity.cost || 0),
        0
    );

    const remaining = state.budget - spent;
    const percentage = state.budget > 0
        ? Math.min((spent / state.budget) * 100, 100)
        : 0;

    const uniqueDays = new Set(
        state.activities.map(activity => activity.date)
    ).size;

    const dailyAverage = uniqueDays > 0 ? spent / uniqueDays : 0;

    $("budgetSummary").innerHTML = `
        <div class="budget-stat"><strong>Total budget</strong><p>${formatMoney(state.budget)}</p></div>
        <div class="budget-stat"><strong>Amount spent</strong><p>${formatMoney(spent)}</p></div>
        <div class="budget-stat"><strong>Remaining</strong><p>${formatMoney(remaining)}</p></div>
        <div class="budget-stat"><strong>Daily average</strong><p>${formatMoney(dailyAverage)}</p></div>
        <div class="budget-stat"><strong>Budget used</strong><p>${percentage.toFixed(1)}%</p></div>
    `;

    $("budgetProgressBar").style.width = `${percentage}%`;

    const categories = {};

    state.activities.forEach(activity => {
        categories[activity.category] =
            (categories[activity.category] || 0) + Number(activity.cost || 0);
    });

    $("budgetCategories").innerHTML = Object.keys(categories).length
        ? Object.entries(categories).map(([category, amount]) => `
            <p><strong>${escapeHTML(category)}:</strong> ${formatMoney(amount)}</p>
        `).join("")
        : "<p>No spending recorded yet.</p>";

    $("budgetAnalytics").innerHTML = `
        <p>${state.activities.length} activities recorded.</p>
        <p>${uniqueDays} itinerary days with spending.</p>
        <p>${remaining < 0 ? "You are over budget." : "You are within budget."}</p>
    `;
}


// 15. SAVED TRIP DATA

function saveActiveTripData() {
    if (!state.activeTripId) return;

    const trip = state.trips.find(item => item.id === state.activeTripId);
    if (!trip) return;

    trip.activities = state.activities;
    trip.budget = state.budget;
    trip.destinations = state.selectedDestination
        ? [state.selectedDestination]
        : (trip.destinations || []);

    saveTrips();
}

function openTrip(tripId) {
    const trip = state.trips.find(item => item.id === tripId);
    if (!trip) return;

    state.activeTripId = trip.id;
    state.activities = Array.isArray(trip.activities) ? [...trip.activities] : [];
    state.budget = Number(trip.budget) || 0;
    state.selectedDestination = trip.destinations?.[0] || null;

    saveActiveTrip();

    if (state.selectedDestination) {
        selectDestination(state.selectedDestination);
    }

    if ($("totalBudget")) $("totalBudget").value = state.budget || "";

    renderBudget();
    renderItinerary();
    renderDashboardActivities();
    changeView("dashboard");
    showToast(`Opened "${trip.name}".`);
}

function renderSavedTrips() {
    const container = $("savedTripsContainer");
    container.innerHTML = "";
    hide($("savedTripsEmpty"));

    if (state.trips.length === 0) {
        show($("savedTripsEmpty"));
        return;
    }

    state.trips.forEach(trip => {
        const card = document.createElement("article");
        card.className = "saved-trip-card";

        const destinations = (trip.destinations || [])
            .map(place => place.name)
            .join(", ");

        card.innerHTML = `
            <h2>${escapeHTML(trip.name)}</h2>
            <p>${escapeHTML(destinations || "No destination selected")}</p>
            <p>${formatDate(trip.startDate)} – ${formatDate(trip.endDate)}</p>
            <p>Budget: ${formatMoney(trip.budget)}</p>
            <p>${(trip.activities || []).length} activities</p>
            <div class="trip-actions">
                <button type="button" data-action="open">Open</button>
                <button type="button" data-action="edit">Edit</button>
                <button type="button" data-action="duplicate">Duplicate</button>
                <button type="button" data-action="delete">Delete</button>
            </div>
        `;

        card.querySelectorAll("button").forEach(button => {
            button.addEventListener("click", () => {
                const action = button.dataset.action;

                if (action === "open") openTrip(trip.id);
                if (action === "edit") openTripModal(trip);
                if (action === "duplicate") duplicateTrip(trip.id);
                if (action === "delete") deleteTrip(trip.id);
            });
        });

        container.appendChild(card);
    });
}


// 16. CREATE, EDIT, DUPLICATE AND DELETE TRIPS

function openTripModal(trip = null) {
    $("tripForm").reset();
    $("tripError").textContent = "";
    hide($("tripError"));

    if (trip) {
        $("tripModalTitle").textContent = "Edit Trip";
        $("tripId").value = trip.id;
        $("tripName").value = trip.name;
        $("tripDestinations").value = (trip.destinations || [])
            .map(place => place.name)
            .join(", ");
        $("tripStartDate").value = trip.startDate;
        $("tripEndDate").value = trip.endDate;
        $("tripBudget").value = trip.budget;
        $("tripNotes").value = trip.notes || "";
    } else {
        $("tripModalTitle").textContent = "Create Trip";
        $("tripId").value = "";
        $("tripBudget").value = state.budget || "";
        $("tripDestinations").value = state.selectedDestination
            ? state.selectedDestination.name
            : "";
    }

    show($("tripModal"));
}

function closeTripModal() {
    hide($("tripModal"));
}

$("createTripBtn")?.addEventListener("click", () => openTripModal());
$("saveCurrentTripBtn")?.addEventListener("click", () => {
    const active = state.trips.find(trip => trip.id === state.activeTripId);
    openTripModal(active || null);
});
$("closeTripModalBtn")?.addEventListener("click", closeTripModal);

$("tripModal")?.addEventListener("click", event => {
    if (event.target === $("tripModal")) closeTripModal();
});

function findDestinationByName(name) {
    const trimmed = name.trim().toLowerCase();

    if (
        state.selectedDestination &&
        state.selectedDestination.name.toLowerCase() === trimmed
    ) {
        return state.selectedDestination;
    }

    return {
        name: name.trim(),
        country: "",
        latitude: null,
        longitude: null,
        timezone: ""
    };
}

$("tripForm")?.addEventListener("submit", event => {
    event.preventDefault();

    const id = $("tripId").value;
    const name = $("tripName").value.trim();
    const destinationNames = $("tripDestinations").value
        .split(",")
        .map(value => value.trim())
        .filter(Boolean);
    const startDate = $("tripStartDate").value;
    const endDate = $("tripEndDate").value;
    const budget = Number($("tripBudget").value);
    const notes = $("tripNotes").value.trim();

    if (!name || !startDate || !endDate || destinationNames.length === 0) {
        showMessage($("tripError"), "Complete all required trip fields.");
        return;
    }

    if (endDate < startDate) {
        showMessage($("tripError"), "End date cannot be before start date.");
        return;
    }

    if (!Number.isFinite(budget) || budget < 0) {
        showMessage($("tripError"), "Enter a valid budget.");
        return;
    }

    const destinations = destinationNames.map(findDestinationByName);

    if (id) {
        const trip = state.trips.find(item => item.id === id);

        if (trip) {
            trip.name = name;
            trip.destinations = destinations;
            trip.startDate = startDate;
            trip.endDate = endDate;
            trip.budget = budget;
            trip.notes = notes;
        }
    } else {
        const trip = {
            id: makeId(),
            name,
            destinations,
            startDate,
            endDate,
            budget,
            notes,
            activities: state.activities.map(activity => ({ ...activity })),
            createdAt: new Date().toISOString()
        };

        state.trips.push(trip);
        state.activeTripId = trip.id;
        state.activities = trip.activities;
        state.budget = budget;
        saveActiveTrip();
    }

    saveTrips();
    renderSavedTrips();
    renderBudget();
    closeTripModal();
    showToast("Trip saved successfully.");
});

function duplicateTrip(tripId) {
    const original = state.trips.find(item => item.id === tripId);
    if (!original) return;

    const copy = {
        ...JSON.parse(JSON.stringify(original)),
        id: makeId(),
        name: `${original.name} (Copy)`,
        createdAt: new Date().toISOString()
    };

    state.trips.push(copy);
    saveTrips();
    renderSavedTrips();
    showToast("Trip duplicated.");
}

function deleteTrip(tripId) {
    if (!confirm("Are you sure you want to delete this trip?")) return;

    state.trips = state.trips.filter(item => item.id !== tripId);

    if (state.activeTripId === tripId) {
        state.activeTripId = null;
        state.activities = [];
        state.budget = 0;
        saveActiveTrip();
    }

    saveTrips();
    renderSavedTrips();
    renderBudget();
    renderItinerary();
    renderDashboardActivities();
    showToast("Trip deleted.");
}


// 17. DESTINATION COMPARISON

async function getPlaceByName(name) {
    const url =
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`;

    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not find ${name}.`);

    const data = await response.json();

    if (!data.results?.length) {
        throw new Error(`No results found for ${name}.`);
    }

    return data.results[0];
}

async function getComparisonWeather(place) {
    const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=auto`;

    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load comparison weather.");

    return response.json();
}

function getLocalTime(place) {
    try {
        return new Date().toLocaleTimeString("en-IN", {
            timeZone: place.timezone,
            hour: "2-digit",
            minute: "2-digit"
        });
    } catch {
        return "Unavailable";
    }
}

$("compareForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const city1 = $("compareCity1").value.trim();
    const city2 = $("compareCity2").value.trim();

    if (!city1 || !city2) {
        showMessage($("comparisonError"), "Enter both destinations.");
        return;
    }

    hide($("comparisonError"));
    $("comparisonResult").innerHTML = "";
    show($("comparisonLoading"));
    $("compareBtn").disabled = true;

    try {
        const [place1, place2] = await Promise.all([
            getPlaceByName(city1),
            getPlaceByName(city2)
        ]);

        const [weather1, weather2] = await Promise.all([
            getComparisonWeather(place1),
            getComparisonWeather(place2)
        ]);

        renderComparison(place1, weather1, place2, weather2);
    } catch (error) {
        showMessage($("comparisonError"), error.message);
    } finally {
        hide($("comparisonLoading"));
        $("compareBtn").disabled = false;
    }
});

function renderComparison(place1, weather1, place2, weather2) {
    const places = [
        { place: place1, weather: weather1 },
        { place: place2, weather: weather2 }
    ];

    $("comparisonResult").innerHTML = `
        <div class="comparison-grid">
            ${places.map(({ place, weather }) => `
                <article class="comparison-card">
                    <h2>${escapeHTML(place.name)}, ${escapeHTML(place.country || "")}</h2>
                    <h3>${weather.current.temperature_2m}°C</h3>
                    <p>${getWeatherDescription(weather.current.weather_code)}</p>
                    <p>Timezone: ${escapeHTML(place.timezone || "Unknown")}</p>
                    <p>Local time: ${getLocalTime(place)}</p>
                    <p>Latitude: ${place.latitude}</p>
                    <p>Longitude: ${place.longitude}</p>
                    <p>Rain chance today: ${
                        weather.daily.precipitation_probability_max[0] ?? "N/A"
                    }%</p>
                    <h3>7-day temperature summary</h3>
                    <p>Highest: ${Math.max(...weather.daily.temperature_2m_max)}°C</p>
                    <p>Lowest: ${Math.min(...weather.daily.temperature_2m_min)}°C</p>
                </article>
            `).join("")}
        </div>
    `;
}


// 18. THEME

function applyTheme() {
    document.body.classList.toggle("dark-theme", state.theme === "dark");

    const icon = state.theme === "dark" ? "☀️" : "🌙";

    if ($("themeToggle")) $("themeToggle").textContent = icon;
    if ($("settingsThemeToggle")) {
        $("settingsThemeToggle").textContent =
            state.theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
    }
}

function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme();
    saveTheme();
}

$("themeToggle")?.addEventListener("click", toggleTheme);
$("settingsThemeToggle")?.addEventListener("click", toggleTheme);


// 19. EXPORT AND IMPORT TRIP DATA

$("exportBtn")?.addEventListener("click", () => {
    const data = {
        trips: state.trips,
        favourites: state.favourites,
        theme: state.theme
    };

    const blob = new Blob(
        [JSON.stringify(data, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "tripwise-data.json";
    link.click();

    URL.revokeObjectURL(url);
    showToast("Trip data exported.");
});

$("importFile")?.addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;

    try {
        const text = await file.text();
        const data = JSON.parse(text);

        if (!data || !Array.isArray(data.trips)) {
            throw new Error("This file is not a valid TripWise backup.");
        }

        state.trips = data.trips;
        state.favourites = Array.isArray(data.favourites)
            ? data.favourites
            : [];

        state.theme = data.theme === "dark" ? "dark" : "light";

        saveTrips();
        saveFavourites();
        saveTheme();
        applyTheme();
        renderSavedTrips();
        renderFavourites();

        showToast("Trip data imported successfully.");
    } catch (error) {
        alert(error.message || "Could not import this file.");
    } finally {
        event.target.value = "";
    }
});


// 20. CLEAR ALL DATA

$("clearDataBtn")?.addEventListener("click", () => {
    const confirmed = confirm(
        "This will permanently delete all saved trips and favourites. Continue?"
    );

    if (!confirmed) return;

    localStorage.removeItem(STORAGE_KEYS.trips);
    localStorage.removeItem(STORAGE_KEYS.favourites);
    localStorage.removeItem(STORAGE_KEYS.activeTrip);

    state.trips = [];
    state.favourites = [];
    state.activeTripId = null;
    state.activities = [];
    state.budget = 0;
    state.selectedDestination = null;

    saveActiveTrip();
    renderSavedTrips();
    renderFavourites();
    renderItinerary();
    renderDashboardActivities();
    renderBudget();

    $("destinationSection").classList.add("hidden");
    setText($("selectedDestinationIndicator"), "No destination selected");

    showToast("All saved data has been cleared.");
});


// 21. INITIALISE APPLICATION

function initialiseApp() {
    loadStoredData();

    renderFavourites();
    renderSavedTrips();
    renderItinerary();
    renderDashboardActivities();
    renderBudget();

    if ($("totalBudget") && state.budget > 0) {
        $("totalBudget").value = state.budget;
    }

    if (state.selectedDestination) {
        selectDestination(state.selectedDestination);
    }

    if (state.activeTripId) {
        saveActiveTrip();
    }

    changeView("dashboard");

    if ($("fromCurrency")) $("fromCurrency").value = "INR";
    if ($("toCurrency")) $("toCurrency").value = "EUR";
}

initialiseApp();