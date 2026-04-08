import { Task } from './scheduler';

const STORAGE_KEY = 'masteryflow_data';

export const loadTasks = (): Task[] => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        console.error("Failed to load tasks", e);
        return [];
    }
};

export const saveTasks = (tasks: Task[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
};

const TITLE_MAPPING_KEY = 'masteryflow_title_mapping';

export const loadTitleMapping = (): Record<string, string> => {
    try {
        const raw = localStorage.getItem(TITLE_MAPPING_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch (e) {
        return {};
    }
};

export const saveTitleMapping = (mapping: Record<string, string>) => {
    localStorage.setItem(TITLE_MAPPING_KEY, JSON.stringify(mapping));
};

export const mergeTasks = (sourceId: string, targetId: string, newTitle: string) => {
    const tasks = loadTasks();
    const source = tasks.find(t => t.id === sourceId);
    const target = tasks.find(t => t.id === targetId);

    if (!source || !target) return tasks;

    // Persist merge rules
    const mapping = loadTitleMapping();
    mapping[source.subtopic] = newTitle;
    mapping[target.subtopic] = newTitle;
    saveTitleMapping(mapping);

    // Filter out source task
    const filteredTasks = tasks.filter(t => t.id !== sourceId);

    // Update target task (and any other tasks that matched these subtopics on the same day if we wanted to be thorough, but merge is usually 1-to-1 UI action)
    // Actually, we should update ALL instances of these subtopics on this specific dueDate to have the new title? 
    // No, the user merged TWO specific cards. But if we want "memory", we should probably apply it to all cards with these subtopics.
    filteredTasks.forEach(t => {
        if (t.id === targetId || (t.dueDate === target.dueDate && (t.subtopic === source.subtopic || t.subtopic === target.subtopic))) {
            t.title = newTitle;
        }
    });

    saveTasks(filteredTasks);
    return filteredTasks;
};

export const updateTaskTitle = (taskId: string, newTitle: string) => {
    const tasks = loadTasks();
    const task = tasks.find(t => t.id === taskId);
    if (task) {
        // Persist rename rule
        const mapping = loadTitleMapping();
        mapping[task.subtopic] = newTitle;
        saveTitleMapping(mapping);

        // Update all instances of this subtopic across the whole schedule? 
        // Usually, if I rename "1.1" to "Intro", I want all "1.1" cards to be "Intro".
        tasks.forEach(t => {
            if (t.subtopic === task.subtopic) {
                t.title = newTitle;
            }
        });
        saveTasks(tasks);
    }
    return tasks;
};
