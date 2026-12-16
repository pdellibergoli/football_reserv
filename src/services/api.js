import { auth } from '../config/firebase';
import { sendPasswordResetEmail } from 'firebase/auth';

const API_BASE = '/api';

async function parseJsonResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Errore HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  // --- USERS ---
  async createUser(userData) {
    const res = await fetch(`${API_BASE}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    return parseJsonResponse(res);
  },

  async resetPassword(email) {
    return sendPasswordResetEmail(auth, email);
  },

  async getUser(userId) {
    const res = await fetch(`${API_BASE}/users?userId=${encodeURIComponent(userId)}`);
    return parseJsonResponse(res);
  },

  async updateUser(userId, userData) {
    const res = await fetch(`${API_BASE}/users?userId=${encodeURIComponent(userId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    return parseJsonResponse(res);
  },

  async getUsers() {
    const res = await fetch(`${API_BASE}/users`);
    return parseJsonResponse(res);
  },

  // --- MATCHES ---
  async getMatches(filters = {}) {
    const params = new URLSearchParams(filters);
    const res = await fetch(`${API_BASE}/matches?${params}`);
    return parseJsonResponse(res);
  },

  async getMatch(matchId) {
    const res = await fetch(`${API_BASE}/matches?matchId=${encodeURIComponent(matchId)}`);
    return parseJsonResponse(res);
  },

  async createMatch(matchData) {
    const res = await fetch(`${API_BASE}/matches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(matchData),
    });
    return parseJsonResponse(res);
  },

  async updateMatch(matchId, matchData) {
    const res = await fetch(`${API_BASE}/matches?matchId=${encodeURIComponent(matchId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(matchData),
    });
    return parseJsonResponse(res);
  },

  async deleteMatch(matchId) {
    const res = await fetch(`${API_BASE}/matches?matchId=${encodeURIComponent(matchId)}`, {
      method: 'DELETE',
    });
    return parseJsonResponse(res);
  },

  // --- BOOKINGS ---
  async createBooking(bookingData) {
    const res = await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bookingData),
    });
    return parseJsonResponse(res);
  },

  async deleteBooking(bookingId) {
    const res = await fetch(`${API_BASE}/bookings?bookingId=${encodeURIComponent(bookingId)}`, {
      method: 'DELETE',
    });
    return parseJsonResponse(res);
  },

  async getUserBookings(userId) {
    const res = await fetch(`${API_BASE}/bookings?userId=${encodeURIComponent(userId)}`);
    return parseJsonResponse(res);
  },

  async getMatchParticipants(matchId) {
    const res = await fetch(`${API_BASE}/bookings?matchId=${encodeURIComponent(matchId)}&type=participants`);
    return parseJsonResponse(res);
  },

  async adminAddParticipant(matchId, userId) {
    const res = await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        matchId,
        userId,
        createdAt: new Date().toISOString(),
        adminAction: true,
      }),
    });
    return parseJsonResponse(res);
  },

  async adminRemoveParticipant(bookingId) {
    const res = await fetch(`${API_BASE}/bookings?bookingId=${encodeURIComponent(bookingId)}`, {
      method: 'DELETE',
    });
    return parseJsonResponse(res);
  },

  // --- RATINGS ---
  async createRating(ratingData) {
    const res = await fetch(`${API_BASE}/ratings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ratingData),
    });
    return parseJsonResponse(res);
  },

  async updateRating(ratingId, ratingData) {
    const res = await fetch(`${API_BASE}/ratings?ratingId=${encodeURIComponent(ratingId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ratingData),
    });
    return parseJsonResponse(res);
  },

  async getMatchRatings(matchId) {
    const res = await fetch(`${API_BASE}/ratings?matchId=${encodeURIComponent(matchId)}`);
    return parseJsonResponse(res);
  },

  async getUserRatings(userId) {
    const res = await fetch(`${API_BASE}/ratings?userId=${encodeURIComponent(userId)}`);
    return parseJsonResponse(res);
  },

  async submitRating(ratingData) {
    if (ratingData.ratingId) {
      return this.updateRating(ratingData.ratingId, ratingData);
    }
    return this.createRating(ratingData);
  },

  // --- FIELDS ---
  async getFields() {
    const res = await fetch(`${API_BASE}/fields`);
    return parseJsonResponse(res);
  },

  async saveField(fieldData) {
    const res = await fetch(`${API_BASE}/fields`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fieldData),
    });
    return parseJsonResponse(res);
  },

  // --- REMINDERS (Admin) ---
  async previewReminders(adminUserId) {
    const res = await fetch(
      `${API_BASE}/reminders?dryRun=true&adminUserId=${encodeURIComponent(adminUserId)}`
    );
    return parseJsonResponse(res);
  },

  async triggerReminders(adminUserId, force = false) {
    const res = await fetch(`${API_BASE}/reminders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminUserId, force }),
    });
    return parseJsonResponse(res);
  },
};