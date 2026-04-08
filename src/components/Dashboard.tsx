import React, { useEffect, useState } from 'react';
import { Task, injectRecoverySession, checkOverdue } from '../logic/scheduler';
import { loadTasks, saveTasks } from '../logic/store';
import { CheckCircle2, Circle, AlertCircle } from 'lucide-react';

const Dashboard: React.FC = () => {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [todayTasks, setTodayTasks] = useState<Task[]>([]);

    useEffect(() => {
        let all = loadTasks();
        // Check overdue
        all = checkOverdue(all);
        setTasks(all); // Save updated overdue status back? Maybe not strictly necessary to persist 'isOverdue' flag if calculated dynamic, but good for UI.
        saveTasks(all);

        const todayStr = new Date().toISOString().split('T')[0];

        // Filter for Today OR Overdue
        const due = all.filter(t => (t.dueDate === todayStr || t.dueDate < todayStr) && !t.completed);

        // Sort: Overdue first, then by topic
        due.sort((a, b) => {
            if (a.dueDate < todayStr && b.dueDate >= todayStr) return -1;
            if (a.dueDate >= todayStr && b.dueDate < todayStr) return 1;
            return a.topic.localeCompare(b.topic);
        });

        setTodayTasks(due);
    }, []);

    const handleComplete = (task: Task, mastery: 'Easy' | 'Medium' | 'Hard') => {
        const updated = tasks.map(t => {
            if (t.id === task.id) {
                return { ...t, completed: true, mastery: mastery };
            }
            return t;
        });

        let finalTasks = updated;

        if (mastery === 'Hard') {
            finalTasks = injectRecoverySession(updated, task);
            alert("Flagged as Hard. Added a recovery session in 2 days.");
        }

        setTasks(finalTasks);
        saveTasks(finalTasks);

        // Remove from local view
        setTodayTasks(prev => prev.filter(p => p.id !== task.id));
    };

    // Stats
    const totalCompleted = tasks.filter(t => t.completed).length;
    const totalMastered = tasks.filter(t => t.completed && t.mastery === 'Easy').length;
    const retentionStrength = totalCompleted > 0 ? Math.round((totalMastered / totalCompleted) * 100) : 0;

    return (
        <div>
            <header style={{ marginBottom: 32 }}>
                <h1>Dagens Gjøremål</h1>
                <p className="text-secondary">Fokus på det som er viktig i dag.</p>

                {/* Retention Card */}
                <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 12,
                    background: 'white',
                    padding: '8px 16px',
                    borderRadius: 50,
                    border: '1px solid var(--color-border)',
                    marginTop: 8
                }}>
                    <div style={{ height: 8, width: 8, borderRadius: '50%', background: retentionStrength > 80 ? 'var(--color-success)' : 'orange' }}></div>
                    <span style={{ fontSize: 14, fontWeight: 500 }}>Læringsutbytte: {retentionStrength}%</span>
                </div>
            </header>

            {todayTasks.length === 0 ? (
                <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                    <CheckCircle2 size={48} style={{ marginBottom: 16, opacity: 0.2 }} />
                    <p>Du er ajour for i dag! Godt jobba.</p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {todayTasks.map(task => {
                        const isOverdue = task.dueDate < new Date().toISOString().split('T')[0];
                        const isPreview = (task.title || '').toLowerCase().startsWith('gjennomgang');
                        const bgColor = isPreview ? '#FFF9C4' : '#E3F2FD';
                        const borderColor = isPreview ? '#FBC02D' : '#2196F3';

                        return (
                            <div key={task.id} className="card" style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 12,
                                background: bgColor,
                                borderLeft: `6px solid ${borderColor}`
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <div>
                                        {isOverdue && (
                                            <span style={{
                                                fontSize: 11, fontWeight: 600, color: 'var(--color-danger)',
                                                background: '#FFEAEA', padding: '2px 6px', borderRadius: 4,
                                                marginBottom: 4, display: 'inline-block'
                                            }}>
                                                FORFALT • {task.dueDate}
                                            </span>
                                        )}
                                        <h3 style={{ fontSize: 16, margin: '0 0 4px', color: '#333' }}>{task.title || task.subtopic}</h3>
                                        <div style={{ fontSize: 13, color: '#555' }}>{task.topic === (task.title || task.subtopic) ? '' : task.topic}</div>
                                    </div>

                                    {/* Mastery Actions */}
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        <button onClick={() => handleComplete(task, 'Easy')} className="btn" style={{ fontSize: 12, background: 'white', color: 'var(--color-success)', border: '1px solid currentColor' }}>Lett</button>
                                        <button onClick={() => handleComplete(task, 'Medium')} className="btn" style={{ fontSize: 12, background: 'white', color: 'orange', border: '1px solid currentColor' }}>Middels</button>
                                        <button onClick={() => handleComplete(task, 'Hard')} className="btn" style={{ fontSize: 12, background: 'white', color: 'var(--color-danger)', border: '1px solid currentColor' }}>Vanskelig</button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default Dashboard;
