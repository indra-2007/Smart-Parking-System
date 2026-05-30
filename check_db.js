import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'fs';

// Look for a service account key or try application default
try {
  // If we don't have admin creds, we can just use the public client SDK with API key
} catch (e) {}
