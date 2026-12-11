// Network settings for shared sessions. Nothing here needs a server of your own.
//
// How a session connects (see transport.js):
//  1. Each device asks a STUN server "what is my network's public address?", which helps two devices find a direct
//     route to each other. With sameNetworkOnly (off since 11 December 2026) that address also became part of the
//     session's name, so only devices on the same network could meet, even with the right code.
//  2. The devices introduce themselves through the Nostr relays below (small public message servers).
//     Only short connection notes pass through them, never lesson data.
//  3. After that, all lesson data goes directly between the devices.
//
// For a school web filter (e.g. Lightspeed), allow:
//  • the site itself (GitHub Pages) and cdn.jsdelivr.net (three.js and the 3D model decoders),
//  • the relays in relayUrls (secure WebSockets, port 443),
//  • the STUN servers in stunServers (UDP; usually a firewall setting rather than a web-filter one),
//  • device-to-device traffic (UDP). Without a TURN relay (turnServers, empty for now) a few connections between
//    different networks may fail; headsets on the same Wi-Fi need "client isolation" off.

export const NET_CONFIG = {
  // Same-room sessions: every headset lines itself up with the real classroom from its room scan (RoomAlign.js,
  // RoomLineUp.js, the floor marks, a lesson address with &room=same). Switched off on 26 November 2026: it
  // needed Space Setup on every headset and was not reliable enough for a class. Instead each headset places the
  // lesson in front of its own wearer and shows the teacher's bench behind the student's own (LabMirror.js).
  // true = allow &room=same again (the code is all still there).
  sameRoom: false,

  // If a headset loses touch with the class (it slept, the Wi-Fi dropped, the network changed), it
  // reconnects by itself and keeps its work. false = the old behaviour: rejoin by reloading the page.
  autoReconnect: true,

  // true = only devices on the same network (same public address) can join each other's sessions (the old
  // behaviour, kept for a LAN-only option later). false (since 11 December 2026) = the class code alone is the
  // way in, from any network. Class codes are eight characters (teacherKey.js), so they cannot be guessed.
  sameNetworkOnly: false,
  // How much of the public IPv4 address must match: 24 = the first three numbers (schools with several
  // public addresses usually have them side by side). 32 = exactly the same address.
  networkPrefix: 24,

  // Fixed, well-known relays (instead of a random pick from a long list), so a web filter only needs
  // these few addresses allowed. Each device uses all of them, so one being down does not matter.
  relayUrls: ['wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom'],

  // Finding the network's public address, and helping devices reach each other.
  stunServers: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'],

  // Only if a network blocks direct connections between devices: a TURN relay that forwards the traffic.
  // Example: [{ urls: 'turn:turn.example.org:3478', username: 'user', credential: 'secret' }]
  turnServers: [],
};
