export type Mastery = 'Easy' | 'Medium' | 'Hard' | 'Pending';

export interface Task {
    id: string;
    topic: string;
    subtopic: string;
    title: string; // NEW: The clean display title (e.g. "1.3 Bokstavregning")
    lectureDate: string; // ISO Date string
    originalDate?: string; // For tracking
    dueDate: string; // ISO Date string
    completed: boolean;
    mastery: Mastery;
    isOverdue?: boolean;
    sourceRow?: any; // To store raw data
}

// Intervals in days relative to T (Lecture Date)
// -1: Dagen før
// 0: På dagen
// 1: Dagen etter
// 7: 7 dager etter
// 21: 21 dager etter
// 42: 6 uker
// 70: 10 uker
// 98: 14 uker
// 126: 18 uker
// 154: 22 uker
const REPETITION_INTERVALS = [-1, 0, 1, 7, 21, 42, 70, 98, 126, 154];

export const generateSchedule = (lectureDateStr: string, title: string, subtopic: string): Task[] => {
    const lectureDate = new Date(lectureDateStr);
    const tasks: Task[] = [];
    const topic = title; // Default topic to title for backward compat

    // Helper to add days
    const addDays = (date: Date, days: number) => {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result;
    };

    REPETITION_INTERVALS.forEach((days) => {
        const dueDate = addDays(lectureDate, days);

        let finalTitle = title;
        // If it is the Preview (T-1), prepend "Gjennomgang av"
        if (days === -1) {
            finalTitle = `Gjennomgang av ${title}`;
        }

        tasks.push({
            id: crypto.randomUUID(),
            topic: topic,
            title: finalTitle,
            subtopic,
            lectureDate: lectureDateStr,
            dueDate: dueDate.toISOString().split('T')[0],
            completed: false,
            mastery: 'Pending'
        });
    });

    return tasks;
};

export const injectRecoverySession = (tasks: Task[], parentTask: Task): Task[] => {
    // If "Hard", inject review in 2 days from TODAY (not lecture date)
    const today = new Date();
    const recoveryDate = new Date(today);
    recoveryDate.setDate(recoveryDate.getDate() + 2);

    const recoveryTask: Task = {
        id: crypto.randomUUID(),
        topic: parentTask.topic,
        title: parentTask.title || parentTask.topic, // Fallback if parent has no title
        subtopic: `${parentTask.subtopic} (Recovery)`,
        lectureDate: parentTask.lectureDate,
        dueDate: recoveryDate.toISOString().split('T')[0],
        completed: false,
        mastery: 'Pending'
    };

    // Insert without displacing others (append)
    return [...tasks, recoveryTask];
};

export const checkOverdue = (tasks: Task[]): Task[] => {
    const todayStr = new Date().toISOString().split('T')[0];

    return tasks.map(t => {
        if (!t.completed && t.dueDate < todayStr) {
            // It is overdue. The instruction says:
            // "Auto-Reschedule: If a task is not completed on its due date, it must automatically move to the "Today" checklist the following day as an overdue priority."
            // Effectively, we just flag it or change the displayed date? 
            // If we change the date, we lose the Schedule logic.
            // Better to keep original date and flag as overdue, UI renders it in "Today" with "Overdue" badge.
            // Or we can actually update the dueDate to today.

            // Let's flag it.
            return { ...t, isOverdue: true };
        }
        return t;
    });
};
