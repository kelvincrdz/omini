import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Library } from './components/Library';
import { Importer } from './components/Importer';
import { Reader } from './components/Reader';
import { getBooks } from './services/db';
import { Book } from './types';

function App() {
  const [books, setBooks] = useState<Book[]>([]);

  const refreshLibrary = async () => {
    const loaded = await getBooks();
    // Sort by last read
    loaded.sort((a, b) => b.lastRead - a.lastRead);
    setBooks(loaded);
  };

  useEffect(() => {
    refreshLibrary();
  }, []);

  return (
    <HashRouter>
        <Routes>
            <Route path="/" element={
                <Layout>
                    <Library books={books} />
                </Layout>
            } />
            <Route path="/import" element={
                <Layout>
                    <Importer onImportComplete={refreshLibrary} />
                </Layout>
            } />
            <Route path="/settings" element={
                <Layout>
                   <div className="p-8">
                       <h1 className="text-2xl font-bold mb-4">Settings</h1>
                       <p className="text-gray-400">Settings placeholder. Configure API Keys and appearance here.</p>
                       <div className="mt-8 p-4 bg-gray-800 rounded-lg">
                           <h3 className="font-bold text-sm text-gray-300 mb-2">Storage Info</h3>
                           <p className="text-xs text-gray-500">
                               Books are stored in IndexedDB (Browser Native). 
                               This ensures 100% offline compatibility.
                           </p>
                       </div>
                   </div>
                </Layout>
            } />
            
            {/* Reader is fullscreen, no layout */}
            <Route path="/read/:id" element={<Reader />} />
            
            <Route path="*" element={<Navigate to="/" />} />
        </Routes>
    </HashRouter>
  );
}

export default App;