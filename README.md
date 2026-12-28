# TripWise — Smart Travel Planner

## Project Overview

TripWise is a smart travel planning web application built using HTML, CSS, and vanilla JavaScript.

It helps users explore destinations, check weather conditions, convert currencies, organise travel itineraries, and manage their trip budgets — all in one place.

## Problem Statement

Planning a trip often involves switching between multiple websites to check weather, understand currency rates, organise activities, and track expenses.

TripWise brings these tasks together in a single, interactive travel planning application.

## Technologies Used

- HTML5
- CSS3
- JavaScript (Vanilla JS)
- LocalStorage
- REST APIs

## APIs Used

1. **Open-Meteo Geocoding API** — searches for destinations and retrieves location information.
   https://open-meteo.com/en/docs/geocoding-api

2. **Open-Meteo Weather API** — retrieves current weather and forecast information.
   https://open-meteo.com/en/docs

3. **Frankfurter API** — retrieves exchange rates for currency conversion.
   https://www.frankfurter.dev/

## Features

- Destination search
- Current weather information
- Multi-day weather forecast
- Destination timezone and local time
- Currency conversion
- Itinerary creation and management
- Activity editing and deletion
- Activity filtering and sorting
- Trip budget tracking
- Saved trips
- Persistent data using LocalStorage
- Responsive user interface
- Light and dark themes

## Advanced Features

[Add the advanced features actually implemented in your project.]

## How to Run the Project

1. Clone or download this repository.
2. Open the project folder in Visual Studio Code.
3. Open `index.html` using Live Server, or open it directly in a browser.
4. Start exploring TripWise!

## Screenshots

## Screenshots

### 1. Homepage
![Homepage](screenshots/homapage.png)

### 2. Trip Creation
![Trip Creation](screenshots/tripcreation.png)

### 3. Event Details
![Event Details](screenshots/eventdetails.png)

### 4. Activities
![Activities](screenshots/activities.png)

## Responsive Behaviour

TripWise is designed to work across desktop and mobile screen sizes.

## Known Limitations

- Trip information is stored locally in the browser using LocalStorage.
- Data is not synchronised across different browsers or devices.
- Weather and exchange-rate information depend on the availability of external APIs.

## Future Improvements

- User authentication and cloud-based trip storage.
- Interactive maps and route planning.
- Collaborative trip planning.
- Integration with hotel and flight booking services.
