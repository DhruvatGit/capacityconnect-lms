import React from 'react';
import { Routes, Route } from 'react-router-dom';

function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-white rounded-xl shadow-sm border border-slate-200 p-8">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-blue-100 text-blue-600 font-bold text-2xl mb-4">
          CC
        </div>
        <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight mb-2">
          Capacity Connect
        </h1>
        <p className="text-sm text-slate-500 mb-6">
          Learning Management System (LMS)
        </p>
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-emerald-800 text-xs font-medium">
          Frontend client initialized with React 18, Vite, and Tailwind CSS.
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
    </Routes>
  );
}

export default App;

