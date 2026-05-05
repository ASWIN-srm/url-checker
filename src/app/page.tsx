"use client";

import { useState, useRef, ChangeEvent } from "react";

type ScanLog = {
  message: string;
  type: 'info' | 'checking' | 'clean' | 'threat';
  timestamp: string;
};

type ScanResult = {
  status: 'idle' | 'uploading' | 'scanning' | 'success' | 'error';
  progress: number;
  logs: ScanLog[];
  fileName: string | null;
  fileSize: string | null;
  errorMessage: string | null;
};

export default function Home() {
  const [isDragging, setIsDragging] = useState(false);
  const [scanState, setScanState] = useState<ScanResult>({
    status: 'idle',
    progress: 0,
    logs: [],
    fileName: null,
    fileSize: null,
    errorMessage: null,
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const formatBytes = (bytes: number, decimals = 2) => {
    if (!+bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  const addLog = (message: string, type: ScanLog['type'] = 'info') => {
    const timestamp = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '.' + new Date().getMilliseconds().toString().padStart(3, '0');
    setScanState(prev => ({
      ...prev,
      logs: [...prev.logs, { message, type, timestamp }]
    }));
  };

  const processFile = async (file: File) => {
    // Reset state
    setScanState({
      status: 'uploading',
      progress: 0,
      logs: [],
      fileName: file.name,
      fileSize: formatBytes(file.size),
      errorMessage: null,
    });
    
    addLog(`Initiating upload for: ${file.name}`, 'info');
    
    // Simulate upload progress
    for (let i = 0; i <= 30; i += 5) {
      await new Promise(r => setTimeout(r, 100));
      setScanState(prev => ({ ...prev, progress: i }));
    }
    
    addLog(`Upload complete. Preparing for security scan...`, 'info');
    
    // Send to backend
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      setScanState(prev => ({ ...prev, status: 'scanning' }));
      
      const response = await fetch('/api/scan', {
        method: 'POST',
        body: formData,
      });
      
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      
      if (!reader) throw new Error("No response body");
      
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value);
        const lines = chunk.split('\n').filter(l => l.trim() !== '');
        
        for (const line of lines) {
          try {
            const data = JSON.parse(line);
            
            if (data.type === 'progress') {
              setScanState(prev => ({ ...prev, progress: 30 + (data.value * 0.7) })); // map 0-100 to 30-100
              addLog(data.message, data.logType || 'checking');
            } else if (data.type === 'result') {
              setScanState(prev => ({ 
                ...prev, 
                progress: 100, 
                status: data.isSafe ? 'success' : 'error',
                errorMessage: data.isSafe ? null : data.reason
              }));
              addLog(data.isSafe ? 'File is clean and safe to use.' : `Threat detected: ${data.reason}`, data.isSafe ? 'clean' : 'threat');
            } else if (data.type === 'error') {
               setScanState(prev => ({
                 ...prev,
                 progress: 100,
                 status: 'error',
                 errorMessage: data.message
               }));
               addLog(`Error: ${data.message}`, 'threat');
            }
          } catch (e) {
            console.error("Error parsing JSON chunk", e);
          }
        }
      }
      
    } catch (error) {
      setScanState(prev => ({ 
        ...prev, 
        status: 'error', 
        errorMessage: 'Connection to scanning server failed.' 
      }));
      addLog('Connection to scanning server failed.', 'threat');
    }
  };

  const resetScanner = () => {
    setScanState({
      status: 'idle',
      progress: 0,
      logs: [],
      fileName: null,
      fileSize: null,
      errorMessage: null,
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <main className="container">
      <div className="header">
        <h1>Aegis File Scanner</h1>
        <p>Enterprise-grade security scanning for your documents.</p>
      </div>

      {scanState.status === 'idle' && (
        <div 
          className={`upload-zone ${isDragging ? 'drag-active' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <svg className="upload-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <h3 className="upload-title">Drag & Drop your file here</h3>
          <p className="upload-subtitle">Supports most document and media types. Max size: 50MB.</p>
          <button className="browse-btn" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
            Browse Files
          </button>
          <input 
            type="file" 
            className="file-input" 
            ref={fileInputRef} 
            onChange={handleFileSelect}
          />
        </div>
      )}

      {scanState.status !== 'idle' && (
        <div className="result-card">
          <div className="file-info">
            <div className="file-icon">
              <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div className="file-details">
              <h4>{scanState.fileName}</h4>
              <p>{scanState.fileSize}</p>
            </div>
            <div className={`status-badge ${scanState.status === 'success' ? 'status-success' : scanState.status === 'error' ? 'status-error' : 'status-scanning'}`}>
              {scanState.status === 'uploading' && <><span className="spin">↻</span> Uploading...</>}
              {scanState.status === 'scanning' && <><span className="pulse">●</span> Scanning...</>}
              {scanState.status === 'success' && <>✓ Clean</>}
              {scanState.status === 'error' && <>✗ Threat Detected</>}
            </div>
          </div>

          <div className="progress-container">
            <div className="progress-header">
              <span>{scanState.status === 'error' ? 'Scan Terminated' : scanState.status === 'success' ? 'Scan Complete' : 'Analysis in progress...'}</span>
              <span>{Math.round(scanState.progress)}%</span>
            </div>
            <div className="progress-track">
              <div 
                className={`progress-fill ${scanState.status === 'error' ? 'error' : ''}`} 
                style={{ width: `${scanState.progress}%` }}
              ></div>
            </div>
          </div>

          <div className="scan-log">
            {scanState.logs.map((log, i) => (
              <div key={i} className={`log-entry ${log.type}`}>
                <span style={{opacity: 0.5}}>[{log.timestamp}]</span> {log.message}
              </div>
            ))}
            {scanState.status === 'scanning' && (
              <div className="log-entry checking pulse">_</div>
            )}
          </div>

          {(scanState.status === 'success' || scanState.status === 'error') && (
            <div className="actions">
              <button className="btn btn-secondary" onClick={resetScanner}>Scan Another File</button>
              {scanState.status === 'success' && (
                <button className="btn btn-primary">Proceed to Download</button>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
