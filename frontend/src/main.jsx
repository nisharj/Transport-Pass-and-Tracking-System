import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import './index.css';
function App(){
 const [status,setStatus]=useState('Not checked');
 async function check(){
 setStatus('Checking…');
 try {const response=await fetch((import.meta.env.VITE_API_URL || '')+'/api/health'); if(!response.ok) throw Error(); const data=await response.json(); setStatus(data.status==='UP'?'Connected':'Unexpected response');} catch {setStatus('Backend unavailable');}
 }
 return <main className="min-h-screen bg-slate-50 text-slate-900"><header className="border-b bg-white px-6 py-5 font-semibold">TPTS / Transport Services</header><section className="mx-auto max-w-5xl px-6 py-16"><p className="text-sm font-semibold text-teal-700">PROJECT FOUNDATION</p><h1 className="mt-4 text-4xl font-bold tracking-tight">Transport Pass and Tracking System</h1><p className="mt-4 max-w-xl text-slate-600">Digital passes, route management and vehicle tracking. The application is currently under development.</p><div className="mt-10 grid gap-4 sm:grid-cols-3">{['Passenger','Driver','Administrator'].map(role=><article key={role} className="rounded-lg border bg-white p-6"><h2 className="font-semibold">{role}</h2><p className="mt-2 text-sm text-slate-500">Portal planned</p></article>)}</div><div className="mt-8 rounded-lg border bg-white p-6"><h2 className="font-semibold">API connection</h2><p role="status" className="my-3 text-sm">{status}</p><button onClick={check} className="rounded-md bg-teal-800 px-4 py-2 text-white">Check backend</button></div></section></main>;
}
createRoot(document.getElementById('root')).render(<App/>);
