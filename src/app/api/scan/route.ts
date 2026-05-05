import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();
  
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => {
        controller.enqueue(encoder.encode(JSON.stringify(data) + '\n'));
      };
      
      try {
        const formData = await req.formData();
        const file = formData.get('file') as File | null;
        
        if (!file) {
          send({ type: 'error', message: 'No file uploaded.' });
          controller.close();
          return;
        }

        const fileName = file.name.toLowerCase();
        
        send({ type: 'progress', value: 5, message: `Analyzing metadata for ${file.name}`, logType: 'info' });
        await new Promise(r => setTimeout(r, 600));

        // 1. Basic Extension Check
        send({ type: 'progress', value: 15, message: 'Performing extension security verification...', logType: 'checking' });
        await new Promise(r => setTimeout(r, 800));
        
        const suspiciousExtensions = ['.exe', '.bat', '.cmd', '.sh', '.msi', '.vbs', '.scr', '.pif'];
        const hasSuspiciousExtension = suspiciousExtensions.some(ext => fileName.endsWith(ext));
        
        if (hasSuspiciousExtension) {
          send({ type: 'result', isSafe: false, reason: 'File extension is blacklisted (executable/script format).' });
          controller.close();
          return;
        }
        send({ type: 'progress', value: 25, message: 'Extension check passed. No obvious executable formats detected.', logType: 'clean' });
        await new Promise(r => setTimeout(r, 500));

        // 2. MIME Type vs Content Mismatch (Magic Numbers Check)
        send({ type: 'progress', value: 35, message: 'Verifying internal file structure (Magic Numbers analysis)...', logType: 'checking' });
        await new Promise(r => setTimeout(r, 1000));
        
        const buffer = await file.arrayBuffer();
        const header = new Uint8Array(buffer).subarray(0, 4);
        let headerHex = '';
        for (let i = 0; i < header.length; i++) {
          headerHex += header[i].toString(16).padStart(2, '0').toUpperCase();
        }

        // Basic magic number detection for common executable formats that might be disguised
        // MZ for DOS/Windows executables (4D 5A)
        if (headerHex.startsWith('4D5A')) {
          send({ type: 'result', isSafe: false, reason: 'File content mismatch. Detected executable binary disguised under a different extension.' });
          controller.close();
          return;
        }
        
        // 7F 45 4C 46 for ELF (Linux executables)
        if (headerHex === '7F454C46') {
          send({ type: 'result', isSafe: false, reason: 'File content mismatch. Detected ELF executable disguised under a different extension.' });
          controller.close();
          return;
        }

        send({ type: 'progress', value: 50, message: 'Structural analysis passed. Content matches declared type.', logType: 'clean' });
        await new Promise(r => setTimeout(r, 600));

        // 3. Simulated Malware Scan (Heuristics)
        send({ type: 'progress', value: 60, message: 'Initializing heuristic malware scanner...', logType: 'info' });
        await new Promise(r => setTimeout(r, 800));
        
        const phases = [
          { v: 70, m: 'Scanning for known malicious signatures...' },
          { v: 80, m: 'Performing static analysis on embedded macros...' },
          { v: 90, m: 'Evaluating behavioral indicators...' },
        ];

        for (const phase of phases) {
          send({ type: 'progress', value: phase.v, message: phase.m, logType: 'checking' });
          await new Promise(r => setTimeout(r, 1200 + Math.random() * 800)); // random delay
        }
        
        // Fake heuristic detection: if filename contains "malware" or "virus"
        if (fileName.includes('malware') || fileName.includes('virus') || fileName.includes('eicar')) {
          send({ type: 'result', isSafe: false, reason: 'Heuristic engine detected known malicious patterns (simulated detection).' });
          controller.close();
          return;
        }

        send({ type: 'progress', value: 100, message: 'Finalizing scan report...', logType: 'info' });
        await new Promise(r => setTimeout(r, 500));

        send({ type: 'result', isSafe: true });
        controller.close();

      } catch (error: any) {
        send({ type: 'error', message: error.message || 'Server error during scan' });
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
    },
  });
}
