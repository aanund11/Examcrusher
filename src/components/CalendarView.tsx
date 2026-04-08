import React, { useState, useEffect } from 'react';
import { loadTasks, mergeTasks, updateTaskTitle } from '../logic/store';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Task } from '../logic/scheduler';

const CalendarView: React.FC = () => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [tasks, setTasks] = useState<Task[]>([]);

    // Drag and Drop state
    const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

    // Modal state
    const [modal, setModal] = useState<{
        isOpen: boolean;
        mode: 'rename' | 'merge';
        sourceId?: string;
        targetId?: string;
        currentTitle: string;
    }>({ isOpen: false, mode: 'rename', currentTitle: '' });

    const [newTitleInput, setNewTitleInput] = useState('');

    useEffect(() => {
        setTasks(loadTasks());
    }, []);

    // Get start of week (Sunday or Monday? Let's say Monday)
    const getStartOfWeek = (d: Date) => {
        const date = new Date(d);
        const day = date.getDay();
        const diff = date.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
        return new Date(date.setDate(diff));
    };

    const startOfWeek = getStartOfWeek(currentDate);
    const weekDays = Array.from({ length: 7 }).map((_, i) => {
        const d = new Date(startOfWeek);
        d.setDate(d.getDate() + i);
        return d;
    });

    const shiftWeek = (direction: 'next' | 'prev') => {
        const newDate = new Date(currentDate);
        newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));
        setCurrentDate(newDate);
    };

    const getTasksForDate = (dateStr: string) => {
        return tasks.filter(t => t.dueDate === dateStr);
    };

    // --- Drag and Drop Handlers ---
    const handleDragStart = (e: React.DragEvent, id: string) => {
        setDraggedTaskId(id);
        e.dataTransfer.effectAllowed = 'move';
        // Transparent drag image or default? Default is fine.
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault(); // Necessary to allow dropping
        e.dataTransfer.dropEffect = 'move';
    };

    const smartMergeTitles = (t1: string, t2: string): string => {
        const prefix = "Gjennomgang av ";

        // Strip prefixes for processing
        let clean1 = t1.startsWith(prefix) ? t1.slice(prefix.length).trim() : t1.trim();
        let clean2 = t2.startsWith(prefix) ? t2.slice(prefix.length).trim() : t2.trim();

        // If both are the same after stripping, just return one
        if (clean1 === clean2) {
            return t1; // Or t2, they are the same
        }

        const needsPrefix = t1.startsWith(prefix) || t2.startsWith(prefix);

        // Combine them simply
        const combined = `${clean1} og ${clean2}`;

        return needsPrefix ? prefix + combined : combined;
    };

    const handleDrop = (e: React.DragEvent, targetId: string) => {
        e.preventDefault();
        if (!draggedTaskId || draggedTaskId === targetId) return;

        const sourceTask = tasks.find(t => t.id === draggedTaskId);
        const targetTask = tasks.find(t => t.id === targetId);

        if (sourceTask && targetTask) {
            const t1 = targetTask.title || targetTask.subtopic;
            const t2 = sourceTask.title || sourceTask.subtopic;

            // Open Merge Modal with smarter suggestion
            setNewTitleInput(smartMergeTitles(t1, t2));
            setModal({
                isOpen: true,
                mode: 'merge',
                sourceId: draggedTaskId,
                targetId: targetId,
                currentTitle: '',
            });
        }
        setDraggedTaskId(null);
    };

    const handleTaskClick = (task: Task) => {
        setNewTitleInput(task.title || task.subtopic);
        setModal({
            isOpen: true,
            mode: 'rename',
            targetId: task.id,
            currentTitle: task.title || task.subtopic,
        });
    };

    const confirmAction = () => {
        if (modal.mode === 'merge' && modal.sourceId && modal.targetId) {
            const updated = mergeTasks(modal.sourceId, modal.targetId, newTitleInput);
            setTasks([...updated]); // Trigger re-render
        } else if (modal.mode === 'rename' && modal.targetId) {
            const updated = updateTaskTitle(modal.targetId, newTitleInput);
            setTasks([...updated]);
        }
        setModal({ isOpen: false, mode: 'rename', currentTitle: '' });
    };

    return (
        <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                <h2>Timeplan</h2>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-ghost" onClick={() => shiftWeek('prev')}><ChevronLeft size={20} /></button>
                    <span style={{ fontWeight: 500 }}>
                        {startOfWeek.toLocaleDateString('nb-NO', { month: 'short', day: 'numeric' })}
                        {' - '}
                        {weekDays[6].toLocaleDateString('nb-NO', { month: 'short', day: 'numeric' })}
                    </span>
                    <button className="btn btn-ghost" onClick={() => shiftWeek('next')}><ChevronRight size={20} /></button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8, overflowX: 'auto' }}>
                {weekDays.map(day => {
                    const dateStr = day.toISOString().split('T')[0];
                    const dayTasks = getTasksForDate(dateStr);
                    const isToday = dateStr === new Date().toISOString().split('T')[0];

                    return (
                        <div key={dateStr} style={{
                            minHeight: 200,
                            border: isToday ? '2px solid var(--color-accent)' : '1px solid var(--color-border)',
                            borderRadius: 8,
                            background: 'white',
                            padding: 8
                        }}>
                            <div style={{
                                fontSize: 12, fontWeight: 600,
                                marginBottom: 8,
                                color: isToday ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                                display: 'flex', flexDirection: 'column', alignItems: 'center'
                            }}>
                                <span style={{ fontSize: 10, textTransform: 'uppercase' }}>{day.toLocaleDateString('nb-NO', { weekday: 'short' })}</span>
                                <span style={{ fontSize: 18 }}>{day.getDate()}</span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                {dayTasks.map(t => (
                                    <div
                                        key={t.id}
                                        draggable
                                        onDragStart={(e) => handleDragStart(e, t.id)}
                                        onDragOver={handleDragOver}
                                        onDrop={(e) => handleDrop(e, t.id)}
                                        onClick={() => handleTaskClick(t)}
                                        style={{
                                            fontSize: 11,
                                            padding: 6,
                                            borderRadius: 4,
                                            cursor: 'pointer',
                                            background: t.completed
                                                ? '#F0F9F4'
                                                : (t.title?.toLowerCase().startsWith('gjennomgang')
                                                    ? '#FFF9C4'
                                                    : '#E3F2FD'),
                                            color: t.completed ? 'var(--color-success)' : 'inherit',
                                            textDecoration: t.completed ? 'line-through' : 'none',
                                            borderLeft: `2px solid ${t.completed ? 'var(--color-success)' : (t.title?.toLowerCase().startsWith('gjennomgang') ? '#FBC02D' : '#2196F3')}`,
                                            opacity: draggedTaskId === t.id ? 0.5 : 1
                                        }}
                                        title="Dra over et annet kort for å slå sammen, eller trykk for å endre navn."
                                    >
                                        {t.title || t.subtopic}
                                    </div>
                                ))}
                                {dayTasks.length === 0 && (
                                    <div style={{ textAlign: 'center', fontSize: 11, color: '#ccc', marginTop: 12 }}>Fri</div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* RENAME / MERGE MODAL */}
            {modal.isOpen && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                    background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    zIndex: 1000
                }}>
                    <div style={{
                        background: 'white', padding: 24, borderRadius: 12, width: 400,
                        boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                            <h3 style={{ margin: 0 }}>
                                {modal.mode === 'merge' ? 'Slå sammen kort' : 'Endre navn'}
                            </h3>
                            <button onClick={() => setModal({ ...modal, isOpen: false })} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                                <X size={20} />
                            </button>
                        </div>

                        <input
                            type="text"
                            className="input"
                            autoFocus
                            value={newTitleInput}
                            onChange={(e) => setNewTitleInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && confirmAction()}
                            style={{ width: '100%', marginBottom: 16 }}
                        />

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                            <button className="btn" onClick={() => setModal({ ...modal, isOpen: false })}>Avbryt</button>
                            <button className="btn btn-primary" onClick={confirmAction}>Lagre</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CalendarView;
