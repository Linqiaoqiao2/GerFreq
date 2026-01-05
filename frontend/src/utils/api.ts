import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds timeout
});

export interface OptionData {
  text: string;
  type: string;
  isCorrect: boolean;
}

export interface WordData {
  Pronunciation: string;
  Plural: string;
  Article: string;
  Category: string;
  Image: string;
  Sound: string;
  Sentence_DE: string;
  Sentence_EN: string;
  Translation?: string;
  English?: string;  // English translation (alternative to Translation)
  Options?: OptionData[];
  POS?: string;  // Part of Speech (词性): NOUN, VERB, ADJ, etc.
  pos?: string;  // Alternative field name from preprocessed data
  pos_explanation?: string;  // Chinese explanation of POS
}

export interface WordsDictionary {
  [word: string]: WordData;
}

export interface WordFrequencyData {
  word: string;
  normalized_word: string;
  language: string;
  frequency: number;
  frequency_per_million: number;
  category: 'very_common' | 'common' | 'uncommon' | 'rare';
  available: boolean;
}

export interface WordFrequencyBatchResponse {
  language: string;
  count: number;
  results: WordFrequencyData[];
}

export interface ImageSearchResult {
  word: string;
  search_query: string;
  image_url: string;
  image_url_small: string;
  image_url_thumb: string;
  image_url_full: string;
  description: string;
  author: string;
  author_url: string;
  source: string;
}

export const apiService = {
  // Get all words
  getWords: async (): Promise<WordsDictionary> => {
    const response = await api.get('/words');
    return response.data;
  },

  // Get a specific word
  getWord: async (word: string): Promise<WordData> => {
    const response = await api.get(`/words/${word}`);
    return response.data;
  },

  // Get user progress
  getProgress: async (): Promise<any> => {
    const response = await api.get('/progress');
    return response.data;
  },

  // Update user progress
  updateProgress: async (data: any): Promise<any> => {
    const response = await api.post('/progress', data);
    return response.data;
  },

  // Upload custom image
  uploadImage: async (word: string, imageFile: File): Promise<string> => {
    const formData = new FormData();
    formData.append('file', imageFile);
    const response = await api.post(`/images/${word}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data.imageUrl;
  },

  // Delete custom image
  deleteImage: async (word: string): Promise<void> => {
    await api.delete(`/images/${word}`);
  },

  // Word Frequency API
  getWordFrequency: async (word: string, lang: string = 'de'): Promise<WordFrequencyData> => {
    const response = await api.get(`/wordfreq/${word}`, {
      params: { lang }
    });
    return response.data;
  },

  getWordFrequencies: async (words: string[], lang: string = 'de'): Promise<WordFrequencyBatchResponse> => {
    // Use POST for large batches, GET for small ones
    if (words.length > 50) {
      const response = await api.post('/wordfreq/batch', {
        words,
        lang
      });
      return response.data;
    } else {
      const wordsStr = words.join(',');
      const response = await api.get('/wordfreq/batch', {
        params: { words: wordsStr, lang }
      });
      return response.data;
    }
  },

  getAvailableLanguages: async (): Promise<string[]> => {
    const response = await api.get('/wordfreq/languages');
    return response.data.languages;
  },

  // Search image from Pexels
  searchImage: async (word: string, orientation: string = 'landscape'): Promise<ImageSearchResult> => {
    const response = await api.get(`/images/search/${word}`, {
      params: { orientation }
    });
    return response.data;
  },
};

export default api;

