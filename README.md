# Watch Party Hub

**Watch Party Hub** is a real-time collaborative video watching platform that allows users to watch videos together in perfect sync. It features built-in voice chat, text chat, and a synchronized video player, making it easy to host virtual movie nights or watch parties with friends.

## Features

-   **Synchronized Playback**: Play, pause, and seek videos in real-time for all participants.
-   **Real-time Voice Chat**: Built-in voice chat with mute/unmute controls and visual indicators.
-   **Text Chat**: integrated chat for messaging while watching.
-   **Room System**: Create private rooms with unique codes to invite friends.
-   **Session Persistence**: Automatically rejoin your room if you accidentally refresh the page.
-   **Host Controls**: Hosts have exclusive control over video playback and room settings.
-   **Responsive Design**: Works seamlessly on desktop and mobile devices.

## Tech Stack

-   **Frontend**: React, TypeScript, Vite, Tailwind CSS
-   **Backend / Realtime**: Supabase (Realtime, Database, Auth)
-   **UI Components**: Shadcn UI, Lucide React
-   **State Management**: React Context, Hooks
-   **WebRTC**: For peer-to-peer voice connections

## Getting Started

### Prerequisites

-   Node.js (v18 or higher)
-   npm or yarn

### Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/aadizzzz/watch-party-hub.git
    cd watch-party-hub
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

3.  Set up Environment Variables:
    Create a `.env` file in the root directory and add your Supabase credentials:
    ```env
    VITE_SUPABASE_URL=your_supabase_url
    VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
    ```

4.  Run the development server:
    ```bash
    npm run dev
    ```

## Developer

Developed by **Aditya**.

-   [GitHub Profile](https://github.com/aadizzzz)
-   [Portfolio](https://aditya-portfolio.vercel.app/) (Replace with actual if available)

## License

This project is licensed under the MIT License.
