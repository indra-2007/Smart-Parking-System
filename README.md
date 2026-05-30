# 🅿️ Smart Parking System

> An IoT-powered intelligent parking management system with real-time monitoring, automated number plate recognition, and a virtual e-wallet — built with React, Firebase, and ESP32.

<br>

## 🌐 Live Demo

### 🔗 **[Visit the Deployed Application →](https://smart-park-v2.web.app)**

<br>

---

## ✨ Features

### 🔐 Admin Portal
- **Real-time Dashboard** — Live occupancy stats, revenue metrics, and slot utilization charts
- **Parking Control** — Monitor and manage individual parking slots with live status
- **Theft Detection** — Automated number plate verification using camera integration
- **Reservation Board** — Track all active, upcoming, and completed reservations
- **Lot Intelligence** — Analytics and heatmaps for parking usage patterns
- **Wallet Administration** — Manage user e-wallet balances and transaction logs
- **Watchlist Management** — Flag and track suspicious vehicles

### 👤 User Portal
- **Vehicle Registration** — Register and manage multiple vehicles
- **Smart Booking** — Reserve parking slots with real-time availability
- **E-Wallet** — Virtual wallet with automatic fee deduction on exit
- **Booking History** — View past and active parking sessions
- **QR Code Passes** — Digital parking passes with QR codes

### ⚙️ Hardware (IoT)
- **ESP32-S3** based parking nodes with ultrasonic sensors
- **Camera Module** for automated number plate capture
- **LCD Display** for real-time slot status
- **NeoPixel LEDs** for visual parking guidance

---

## 🛠️ Tech Stack

| Layer        | Technology                          |
| ------------ | ----------------------------------- |
| Frontend     | React 19, Vite, Tailwind CSS       |
| Backend      | Firebase (Firestore, Auth, Hosting) |
| Cloud Fn     | Firebase Cloud Functions            |
| Hardware     | ESP32-S3, Arduino C++               |
| Charts       | Recharts                            |
| Animations   | Framer Motion                       |
| Maps         | Leaflet                             |

---

## 📁 Project Structure

```
├── src/
│   ├── components/        # Reusable UI components (Navbar, Charts, LiveFeed, etc.)
│   ├── context/            # React Context (Auth, Theme)
│   ├── hooks/              # Custom hooks (useAnimatedNumber, useDebounce, useMaster)
│   ├── lib/                # Business logic (parking ops, analytics, utilities)
│   ├── pages/              # Admin pages (Dashboard, ParkingControl, TheftDetection, etc.)
│   ├── user/               # User portal (Landing, Booking, Wallet, Vehicle management)
│   ├── App.jsx             # Root app with routing
│   ├── firebase.js         # Firebase configuration
│   └── main.jsx            # Entry point
├── public/                 # Static assets (favicon, icons)
├── functions/              # Firebase Cloud Functions
├── firmware/               # ESP32 Arduino firmware
│   └── SmartPark/          # Main firmware sketch
├── firebase.json           # Firebase hosting & Firestore config
├── firestore.rules         # Firestore security rules
├── firestore.indexes.json  # Firestore compound indexes
├── storage.rules           # Firebase Storage security rules
├── package.json            # Dependencies & scripts
└── vite.config.js          # Vite build configuration
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** (v18 or later)
- **Firebase CLI** (`npm install -g firebase-tools`)

### Installation

```bash
# Clone the repository
git clone https://github.com/indra-2007/Smart-Parking-System.git
cd Smart-Parking-System

# Install dependencies
npm install

# Start development server
npm run dev
```

### Deploy to Firebase

```bash
# Login to Firebase
firebase login

# Build the production bundle
npm run build

# Deploy to Firebase Hosting
firebase deploy
```

---

## 📄 License

This project is part of the **Experiential Learning — 2nd Semester** curriculum.

---

<p align="center">
  <b>⭐ If you found this project helpful, give it a star!</b>
</p>
