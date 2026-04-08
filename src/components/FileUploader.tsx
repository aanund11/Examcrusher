import React, { useCallback, useState } from 'react';
import { Upload, Calendar } from 'lucide-react';
import { read, utils } from 'xlsx';
import { generateSchedule, Task } from '../logic/scheduler';
import { saveTasks, loadTitleMapping } from '../logic/store';

const FileUploader: React.FC = () => {
    const [semesterStart, setSemesterStart] = useState<string>(
        new Date().toISOString().split('T')[0]
    );

    const [uploadStatus, setUploadStatus] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);

    const getDayOffset = (dayStr: string): number => {
        const d = dayStr.toLowerCase().trim();
        // English
        if (d.includes('mon')) return 0;
        if (d.includes('tue')) return 1;
        if (d.includes('wed')) return 2;
        if (d.includes('thu')) return 3;
        if (d.includes('fri')) return 4;
        if (d.includes('sat')) return 5;
        if (d.includes('sun')) return 6;

        // Norwegian (Bokmål & Nynorsk/Sidemål)
        // Common: Mandag/Måndag, Tirsdag/Tysdag, Onsdag, Torsdag, Fredag, Lørdag/Laurdag, Søndag/Sundag
        if (d.includes('man') || d.includes('mån')) return 0; // Mandag, Måndag
        if (d.includes('tir') || d.includes('tys')) return 1; // Tirsdag, Tysdag
        if (d.includes('ons')) return 2; // Onsdag
        if (d.includes('tor')) return 3; // Torsdag
        if (d.includes('fre')) return 4; // Fredag
        if (d.includes('lør') || d.includes('lau')) return 5; // Lørdag, Laurdag
        if (d.includes('søn') || d.includes('sun')) return 6; // Søndag, Sundag

        return 0; // Default to Monday if unknown
    };

    // Helper to get ISO week number
    const getISOWeekNumber = (d: Date): number => {
        const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
        const dayNum = date.getUTCDay() || 7;
        date.setUTCDate(date.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
        return Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    };

    const getISOWeekDate = (w: number, y: number) => {
        const simple = new Date(y, 0, 1 + (w - 1) * 7);
        const dow = simple.getDay();
        const ISOweekStart = simple;
        if (dow <= 4)
            ISOweekStart.setDate(simple.getDate() - simple.getDay() + 1);
        else
            ISOweekStart.setDate(simple.getDate() + 8 - simple.getDay());
        return ISOweekStart;
    };

    const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (evt) => {
            const bstr = evt.target?.result;
            // Use array buffer for better character support if possible, but binary string is standard for 'read' type: binary
            // Let's stick to binary for now unless user confirms encoding issues, but 'read' can handle it.
            // Actually, safest for international chars is often array buffer, let's try to switch if easy. 
            // But FileReader readAsBinaryString was called. Let's trust it for a moment, or switch to ArrayBuffer?
            // Step 1: Parse as Array of Arrays to find header row
            const wb = read(bstr, { type: 'binary' });
            const wsname = wb.SheetNames[0];
            const ws = wb.Sheets[wsname];
            const aos = utils.sheet_to_json<any[]>(ws, { header: 1 }); // Array of Arrays

            // Find Header Row: Look for row containing "Veke" or "Week" or "Date"
            let headerRowIndex = -1;
            const headerKeywords = ['veke', 'uke', 'week', 'date', 'dato'];

            for (let i = 0; i < Math.min(aos.length, 20); i++) {
                const row = aos[i];
                if (!row || row.length === 0) continue;
                const rowStr = row.map(c => String(c || '').toLowerCase()).join(' ');
                if (headerKeywords.some(kw => rowStr.includes(kw))) {
                    headerRowIndex = i;
                    break;
                }
            }

            if (headerRowIndex === -1) {
                console.log("First 5 rows for debug:", aos.slice(0, 5));
                alert("Could not detect a valid header row. I looked for 'Veke', 'Uke', 'Week'. Check console for what I saw.");
                return;
            }

            const headers = aos[headerRowIndex].map(h => String(h || '').trim());
            const rawData = aos.slice(headerRowIndex + 1);

            // Map headers to indices
            const getIndex = (keywords: string[]) => headers.findIndex(h =>
                keywords.some(kw => h.toLowerCase().includes(kw.toLowerCase()))
            );

            const idxWeek = getIndex(['Veke', 'Uke', 'Week']);
            const idxDay = getIndex(['Dag', 'Day']);
            const idxDate = getIndex(['Date', 'Dato']);
            const idxTopic = getIndex(['Tema', 'Topic', 'Emne']);

            const titleMapping = loadTitleMapping();

            const startDateObj = new Date(semesterStart);
            const startYear = startDateObj.getFullYear();

            // SMART MODE DETECTION
            let parsingMode: 'ISO' | 'Relative' = 'ISO';

            if (idxWeek > -1) {
                for (const row of rawData) {
                    const wVal = row[idxWeek];
                    if (wVal) {
                        const wNum = typeof wVal === 'string' ? parseInt(wVal.replace(/[^0-9]/g, '')) : parseInt(wVal);
                        if (!isNaN(wNum)) {
                            const startISO = getISOWeekNumber(startDateObj);
                            // If the File Week is close to the Start ISO Week (+/- 10 weeks), assume ISO.
                            if (Math.abs(wNum - startISO) < 10) {
                                parsingMode = 'ISO';
                            } else {
                                parsingMode = 'Relative';
                            }
                            console.log(`Detected Mode: ${parsingMode} (File: ${wNum}, Start: ${startISO})`);
                            break;
                        }
                    }
                }
            }

            const newTasks: Task[] = [];

            // Track unique tasks to prevent duplicates (Date + Topic Name)
            const seenTasks = new Set<string>();

            // Variables for fill-down
            let lastWeek: any = null;
            let lastDay: any = null;

            rawData.forEach((row: any[]) => {
                if (!row || row.length === 0) return;

                let weekVal = idxWeek > -1 ? row[idxWeek] : undefined;
                let dayVal = idxDay > -1 ? row[idxDay] : undefined;
                let dateVal = idxDate > -1 ? row[idxDate] : undefined;

                // Fill down logic
                if (weekVal !== undefined && weekVal !== null && String(weekVal).trim() !== '') {
                    lastWeek = weekVal;
                } else {
                    weekVal = lastWeek;
                }

                if (dayVal !== undefined && dayVal !== null && String(dayVal).trim() !== '') {
                    lastDay = dayVal;
                } else {
                    dayVal = lastDay;
                }

                // Topic Extraction
                const topicRaw = (idxTopic > -1 ? row[idxTopic] : undefined);
                let topicStr = topicRaw ? String(topicRaw).trim() : '';

                // If "Topic" column is empty/header-like, maybe try to guess or skip?
                // User wants only SPECIFIC topics like "1.3 Bokstavregning".
                // If it starts with "Kapittel", we skip (header).
                // ALSO SKIP "BONUSTIME" or similar valid-but-unwanted entries.
                if (!topicStr ||
                    topicStr.toLowerCase().startsWith('kapittel') ||
                    topicStr.toLowerCase().startsWith('tema') ||
                    topicStr.toLowerCase().includes('bonus') // Filter out bonus hours
                ) {
                    return;
                }

                // Removed strict 'hasExercises' check. 
                // If a row has a valid Topic (that isn't filtered out), we count it as a task.
                // This ensures "Gjennomgang" rows or rows with just a topic are included.

                let finalDateStr: string | null = null;

                if (dateVal) {
                    if (typeof dateVal === 'number') {
                        const dateObj = new Date(Math.round((dateVal - 25569) * 86400 * 1000));
                        finalDateStr = dateObj.toISOString().split('T')[0];
                    } else {
                        try {
                            const d = new Date(dateVal);
                            if (!isNaN(d.getTime())) finalDateStr = d.toISOString().split('T')[0];
                        } catch (e) { }
                    }
                } else if (weekVal) {
                    const weekNum = typeof weekVal === 'string'
                        ? parseInt(weekVal.replace(/[^0-9]/g, '') || '1')
                        : parseInt(weekVal);
                    const safeDay = dayVal || 'Mon';

                    if (!isNaN(weekNum)) {
                        const dayOffset = getDayOffset(String(safeDay));
                        let targetDate = new Date(startDateObj);

                        if (parsingMode === 'ISO') {
                            const isoMonday = getISOWeekDate(weekNum, startYear);
                            targetDate = new Date(isoMonday);
                            targetDate.setDate(targetDate.getDate() + dayOffset);
                        } else {
                            targetDate.setDate(startDateObj.getDate() + ((weekNum - 1) * 7) + dayOffset);
                        }
                        finalDateStr = targetDate.toISOString().split('T')[0];
                    }
                }

                if (finalDateStr) {
                    // APPLY MERGE MEMORY: Check if this subtopic has been renamed/merged before
                    const mappedTitle = titleMapping[topicStr] || topicStr;

                    // DEDUPLICATE: Check if we already scheduled this title for this Date
                    // This is where the magic happens: if "1.1" and "1.2" both map to "Ch 1", they merge.
                    const uniqueKey = `${finalDateStr}||${mappedTitle}`;

                    if (seenTasks.has(uniqueKey)) {
                        return; // Already added this Title for this Day
                    }
                    seenTasks.add(uniqueKey);

                    // Generate Schedule using the mapped title
                    const generated = generateSchedule(finalDateStr, mappedTitle, topicStr);
                    newTasks.push(...generated);
                }
            });

            if (newTasks.length > 0) {
                saveTasks(newTasks);
                setUploadStatus({
                    msg: `Suksess! ✅ Genererte ${newTasks.length} kort. Gamle kort er slettet.`,
                    type: 'success'
                });
            } else {
                setUploadStatus({
                    msg: "Fant ingen gyldige rader. Sjekk at timeplanen har 'Dato'/'Veke' og 'Emne'.",
                    type: 'error'
                });
            }
        };
        reader.onerror = () => {
            setUploadStatus({ msg: "Feil ved lesing av fil.", type: 'error' });
        };
        reader.readAsBinaryString(file);
    }, [semesterStart, setUploadStatus]);

    return (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px', maxWidth: 600, margin: '0 auto' }}>
            <div style={{ marginBottom: 16 }}>
                <div style={{
                    width: 64, height: 64,
                    background: 'var(--color-bg)',
                    borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    margin: '0 auto'
                }}>
                    <Upload size={32} color="var(--color-text-secondary)" />
                </div>
            </div>

            {/* STATUS MESSAGE */}
            {uploadStatus && (
                <div style={{
                    margin: '16px auto',
                    padding: '12px',
                    borderRadius: 8,
                    background: uploadStatus.type === 'success' ? '#F0F9F4' : '#FFF5F5',
                    color: uploadStatus.type === 'success' ? 'var(--color-success)' : 'var(--color-danger)',
                    border: `1px solid ${uploadStatus.type === 'success' ? 'var(--color-success)' : 'var(--color-danger)'}`,
                    fontSize: 14,
                    fontWeight: 500
                }}>
                    {uploadStatus.msg}
                </div>
            )}
            <h2>Last opp timeplan (Excel)</h2>
            <p className="text-secondary" style={{ margin: '0 auto 24px' }}>
                Last opp Excel-filen din. Vi støtter <strong>Dato</strong> kolonner eller <strong>Veke/Dag</strong> format.
            </p>

            {/* Semester Start Date Picker */}
            <div style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                marginBottom: 32, padding: 16, background: 'var(--color-bg)', borderRadius: 8
            }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                    Semesterstart (Mandag i første uke)
                </label>
                <div style={{ position: 'relative' }}>
                    <Calendar size={16} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--color-text-secondary)' }} />
                    <input
                        type="date"
                        value={semesterStart}
                        onChange={(e) => setSemesterStart(e.target.value)}
                        style={{
                            padding: '8px 12px 8px 36px',
                            borderRadius: 6,
                            border: '1px solid var(--color-border)',
                            fontFamily: 'inherit'
                        }}
                    />
                </div>
                <p style={{ fontSize: 11, color: 'var(--color-text-secondary)', margin: 0 }}>
                    Brukes til å beregne datoer fra "Veke"-kolonner.
                </p>
            </div>

            <div style={{ display: 'inline-block', position: 'relative' }}>
                <input
                    type="file"
                    accept=".xlsx, .xls"
                    onChange={handleFileUpload}
                    style={{
                        position: 'absolute',
                        top: 0, left: 0, width: '100%', height: '100%',
                        opacity: 0, cursor: 'pointer'
                    }}
                />
                <button className="btn btn-primary">
                    Velg Excel-fil
                </button>
            </div>

            <div style={{ marginTop: 32, textAlign: 'left', background: 'var(--color-bg)', padding: 16, borderRadius: 8, fontSize: 13 }}>
                <strong>Støttede formater:</strong>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 8 }}>
                    <div>
                        <span style={{ display: 'block', fontSize: 11, color: 'var(--color-text-secondary)', marginBottom: 4 }}>OPTION A: EXPLICIT DATES</span>
                        <ul style={{ paddingLeft: 20, margin: 0 }}>
                            <li>Date (2023-10-01)</li>
                            <li>Topic</li>
                            <li>Subtopic</li>
                        </ul>
                    </div>
                    <div>
                        <span style={{ display: 'block', fontSize: 11, color: 'var(--color-text-secondary)', marginBottom: 4 }}>OPTION B: WEEK & DAY</span>
                        <ul style={{ paddingLeft: 20, margin: 0 }}>
                            <li>Week (1, 2...)</li>
                            <li>Day (Mon, Tue...)</li>
                            <li>Topic</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FileUploader;
