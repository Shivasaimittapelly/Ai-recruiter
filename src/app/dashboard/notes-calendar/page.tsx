'use client';

import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { Plus, Edit, Trash2, Pin, PinOff, Calendar, Search, MoreVertical, ChevronDown, X, Check, Save, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { format, isToday, isTomorrow, isPast, parseISO, startOfDay } from 'date-fns';

interface Note {
  id: string;
  title: string;
  content: string;
  color?: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Reminder {
  id: string;
  title: string;
  description?: string;
  dueDate: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

const NOTE_COLORS = [
  { value: '#fef3c7', label: 'Yellow', border: '#f59e0b' },
  { value: '#dbeafe', label: 'Blue', border: '#3b82f6' },
  { value: '#dcfce7', label: 'Green', border: '#22c55e' },
  { value: '#fce7f3', label: 'Pink', border: '#ec4899' },
  { value: '#f3e8ff', label: 'Purple', border: '#a855f7' },
  { value: '#fed7aa', label: 'Orange', border: '#f97316' },
  { value: '#e0e7ff', label: 'Indigo', border: '#6366f1' },
  { value: '#f1f5f9', label: 'Gray', border: '#94a3b8' },
];

export default function NotesCalendarPage() {
  const [activeTab, setActiveTab] = useState<'notes' | 'calendar'>('notes');
  const [notes, setNotes] = useState<Note[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Note modal state
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteColor, setNoteColor] = useState(NOTE_COLORS[0].value);
  const [notePinned, setNotePinned] = useState(false);
  const [savingNote, setSavingNote] = useState(false);

  // Reminder modal state
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDescription, setReminderDescription] = useState('');
  const [reminderDueDate, setReminderDueDate] = useState('');
  const [savingReminder, setSavingReminder] = useState(false);

  // Fetch data
  const fetchNotes = async () => {
    try {
      const res = await fetch('/api/notes');
      const data = await res.json();
      if (data.notes) setNotes(data.notes);
    } catch (error) {
      console.error('Failed to fetch notes:', error);
    }
  };

  const fetchReminders = async () => {
    try {
      const res = await fetch('/api/reminders');
      const data = await res.json();
      if (data.reminders) setReminders(data.reminders);
    } catch (error) {
      console.error('Failed to fetch reminders:', error);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchNotes(), fetchReminders()]);
      setLoading(false);
    };
    loadData();
  }, []);

  // Filter notes by search
  const filteredNotes = notes.filter(note =>
    note.title.toLowerCase().includes(search.toLowerCase()) ||
    note.content.toLowerCase().includes(search.toLowerCase())
  );

  // Note actions
  const handleNewNote = () => {
    setEditingNote(null);
    setNoteTitle('');
    setNoteContent('');
    setNoteColor(NOTE_COLORS[0].value);
    setNotePinned(false);
    setShowNoteModal(true);
  };

  const handleEditNote = (note: Note) => {
    setEditingNote(note);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteColor(note.color || NOTE_COLORS[0].value);
    setNotePinned(note.isPinned);
    setShowNoteModal(true);
  };

  const handleSaveNote = async () => {
    if (!noteTitle.trim()) return;
    setSavingNote(true);
    try {
      const url = editingNote ? `/api/notes/${editingNote.id}` : '/api/notes';
      const method = editingNote ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: noteTitle,
          content: noteContent,
          color: noteColor,
          isPinned: notePinned,
        }),
      });
      if (res.ok) {
        setShowNoteModal(false);
        fetchNotes();
      }
    } catch (error) {
      console.error('Failed to save note:', error);
    }
    setSavingNote(false);
  };

  const handleDeleteNote = async (id: string) => {
    if (!confirm('Delete this note?')) return;
    try {
      const res = await fetch(`/api/notes/${id}`, { method: 'DELETE' });
      if (res.ok) fetchNotes();
    } catch (error) {
      console.error('Failed to delete note:', error);
    }
  };

  const handleTogglePin = async (note: Note) => {
    try {
      const res = await fetch(`/api/notes/${note.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPinned: !note.isPinned }),
      });
      if (res.ok) fetchNotes();
    } catch (error) {
      console.error('Failed to toggle pin:', error);
    }
  };

  // Reminder actions
  const handleNewReminder = () => {
    setEditingReminder(null);
    setReminderTitle('');
    setReminderDescription('');
    setReminderDueDate(format(new Date(), 'yyyy-MM-dd'));
    setShowReminderModal(true);
  };

  const handleEditReminder = (reminder: Reminder) => {
    setEditingReminder(reminder);
    setReminderTitle(reminder.title);
    setReminderDescription(reminder.description || '');
    setReminderDueDate(format(parseISO(reminder.dueDate), 'yyyy-MM-dd'));
    setShowReminderModal(true);
  };

  const handleSaveReminder = async () => {
    if (!reminderTitle.trim()) return;
    setSavingReminder(true);
    try {
      const url = editingReminder ? `/api/reminders/${editingReminder.id}` : '/api/reminders';
      const method = editingReminder ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: reminderTitle,
          description: reminderDescription,
          dueDate: reminderDueDate,
          completed: editingReminder?.completedAt ? true : undefined,
        }),
      });
      if (res.ok) {
        setShowReminderModal(false);
        fetchReminders();
      }
    } catch (error) {
      console.error('Failed to save reminder:', error);
    }
    setSavingReminder(false);
  };

  const handleDeleteReminder = async (id: string) => {
    if (!confirm('Delete this reminder?')) return;
    try {
      const res = await fetch(`/api/reminders/${id}`, { method: 'DELETE' });
      if (res.ok) fetchReminders();
    } catch (error) {
      console.error('Failed to delete reminder:', error);
    }
  };

  const handleToggleComplete = async (reminder: Reminder) => {
    try {
      const res = await fetch(`/api/reminders/${reminder.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !reminder.completedAt }),
      });
      if (res.ok) fetchReminders();
    } catch (error) {
      console.error('Failed to toggle reminder:', error);
    }
  };

  // Group reminders by date
  const groupedReminders = reminders.reduce((acc, reminder) => {
    const dateKey = format(parseISO(reminder.dueDate), 'yyyy-MM-dd');
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(reminder);
    return acc;
  }, {} as Record<string, Reminder[]>);

  const sortedDates = Object.keys(groupedReminders).sort();

  const getReminderStatus = (reminder: Reminder) => {
    if (reminder.completedAt) return { label: 'Completed', variant: 'success' as const };
    const dueDate = startOfDay(parseISO(reminder.dueDate));
    const today = startOfDay(new Date());
    if (dueDate < today) return { label: 'Overdue', variant: 'danger' as const };
    if (isToday(dueDate)) return { label: 'Today', variant: 'info' as const };
    if (isTomorrow(dueDate)) return { label: 'Tomorrow', variant: 'warning' as const };
    return { label: 'Upcoming', variant: 'default' as const };
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Notes & Calendar</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Personal notes and calendar reminders</p>
          </div>
          {activeTab === 'notes' && (
            <Button onClick={handleNewNote}>
              <Plus className="w-4 h-4 mr-1" />
              New Note
            </Button>
          )}
          {activeTab === 'calendar' && (
            <Button onClick={handleNewReminder}>
              <Plus className="w-4 h-4 mr-1" />
              New Reminder
            </Button>
          )}
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'notes' | 'calendar')} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="notes">
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border rounded flex items-center justify-center">
                  <span className="text-xs">📝</span>
                </div>
                Notes
              </span>
            </TabsTrigger>
            <TabsTrigger value="calendar">
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Calendar
              </span>
            </TabsTrigger>
          </TabsList>

          {/* Notes Tab */}
          <TabsContent value="notes" className="mt-4">
            <div className="space-y-4">
              {/* Search */}
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="search"
                  placeholder="Search notes..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Notes Grid */}
              {filteredNotes.length === 0 ? (
                <Card variant="outlined" padding="lg" className="text-center py-12">
                  <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
                    <span className="text-2xl">📝</span>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-1">No notes yet</h3>
                  <p className="text-gray-500 dark:text-gray-400 mb-4">Create your first personal note</p>
                  <Button onClick={handleNewNote}>
                    <Plus className="w-4 h-4 mr-1" />
                    Create Note
                  </Button>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filteredNotes.map((note) => (
                    <Card
                      key={note.id}
                      variant="default"
                      padding="none"
                      className="overflow-hidden relative h-full flex flex-col"
                      style={{ borderLeft: `4px solid ${note.color || NOTE_COLORS[0].border}` }}
                    >
                      {note.isPinned && (
                        <div className="absolute top-2 right-2 z-10">
                          <Pin className="w-4 h-4 text-yellow-500" />
                        </div>
                      )}
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-medium text-gray-900 dark:text-white truncate pr-2">{note.title}</h4>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleTogglePin(note)}
                              className="p-1 text-gray-400 hover:text-yellow-500 rounded"
                              title={note.isPinned ? 'Unpin' : 'Pin'}
                            >
                              {note.isPinned ? <Pin className="w-4 h-4" /> : <PinOff className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => handleEditNote(note)}
                              className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded"
                              title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteNote(note.id)}
                              className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="flex-1 pt-0">
                        <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-4 whitespace-pre-wrap">
                          {note.content || '(empty)'}
                        </p>
                      </CardContent>
                      <CardFooter className="pt-0 border-t border-gray-100 dark:border-gray-800">
                        <p className="text-xs text-gray-400 dark:text-gray-500">
                          Updated {format(parseISO(note.updatedAt), 'MMM d, yyyy HH:mm')}
                        </p>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Calendar Tab */}
          <TabsContent value="calendar" className="mt-4">
            {reminders.length === 0 ? (
              <Card variant="outlined" padding="lg" className="text-center py-12">
                <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
                  <Calendar className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-1">No reminders yet</h3>
                <p className="text-gray-500 dark:text-gray-400 mb-4">Create reminders to stay on track</p>
                <Button onClick={handleNewReminder}>
                  <Plus className="w-4 h-4 mr-1" />
                  Create Reminder
                </Button>
              </Card>
            ) : (
              <div className="space-y-6 max-w-2xl">
                {sortedDates.map((dateKey) => {
                  const dayReminders = groupedReminders[dateKey];
                  const date = parseISO(dateKey);
                  const isTodayDate = isToday(date);
                  const isTomorrowDate = isTomorrow(date);
                  const isPastDate = isPast(date) && !isTodayDate;

                  return (
                    <Card key={dateKey} variant="outlined" padding="md">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className={clsx(
                            'w-12 h-12 rounded-lg flex items-center justify-center font-bold text-white',
                            isTodayDate ? 'bg-blue-600' : isTomorrowDate ? 'bg-green-600' : isPastDate ? 'bg-gray-400' : 'bg-purple-600'
                          )}>
                            <span className="text-lg">{format(date, 'd')}</span>
                          </div>
                          <div>
                            <p className={clsx('font-medium', isTodayDate ? 'text-blue-600 dark:text-blue-400' : 'text-gray-900 dark:text-white')}>
                              {isTodayDate ? 'Today' : isTomorrowDate ? 'Tomorrow' : format(date, 'EEEE, MMMM d, yyyy')}
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{dayReminders.length} reminder{dayReminders.length !== 1 ? 's' : ''}</p>
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2">
                        {dayReminders.map((reminder) => {
                          const status = getReminderStatus(reminder);
                          return (
                            <div key={reminder.id} className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-100 dark:border-gray-700">
                              <button
                                onClick={() => handleToggleComplete(reminder)}
                                className={clsx(
                                  'mt-1 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors',
                                  reminder.completedAt
                                    ? 'bg-green-500 border-green-500 text-white'
                                    : 'border-gray-300 dark:border-gray-600 hover:border-blue-500'
                                )}
                              >
                                {reminder.completedAt && <Check className="w-3 h-3" />}
                              </button>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className={clsx(
                                    'font-medium truncate',
                                    reminder.completedAt ? 'text-gray-400 dark:text-gray-500 line-through' : 'text-gray-900 dark:text-white'
                                  )}>
                                    {reminder.title}
                                  </h4>
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => handleEditReminder(reminder)}
                                      className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded"
                                      title="Edit"
                                    >
                                      <Edit className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteReminder(reminder.id)}
                                      className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded"
                                      title="Delete"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                {reminder.description && (
                                  <p className={clsx(
                                    'text-sm mt-1 line-clamp-2',
                                    reminder.completedAt ? 'text-gray-400 dark:text-gray-500' : 'text-gray-600 dark:text-gray-400'
                                  )}>
                                    {reminder.description}
                                  </p>
                                )}
                                <div className="flex items-center gap-2 mt-2">
                                  <Badge variant={status.variant} size="sm">{status.label}</Badge>
                                  <span className="text-xs text-gray-400 dark:text-gray-500">
                                    {format(parseISO(reminder.dueDate), 'HH:mm')}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Note Modal */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowNoteModal(false)}>
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{editingNote ? 'Edit Note' : 'New Note'}</CardTitle>
                <button onClick={() => setShowNoteModal(false)} className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title</label>
                <Input
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title"
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Color</label>
                <div className="flex flex-wrap gap-2">
                  {NOTE_COLORS.map((c) => (
                    <button
                      key={c.value}
                      onClick={() => setNoteColor(c.value)}
                      className={clsx(
                        'w-8 h-8 rounded-lg border-2 transition-all',
                        noteColor === c.value ? 'scale-110 ring-2 ring-offset-2' : '',
                        `border-${c.border.replace('#', '')}`
                      )}
                      style={{ backgroundColor: c.value }}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Content</label>
                <Textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write your note here..."
                  rows={8}
                  className="w-full"
                />
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={notePinned}
                  onChange={(e) => setNotePinned(e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Pin to top</span>
              </label>
            </CardContent>
            <CardFooter className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowNoteModal(false)}>Cancel</Button>
              <Button onClick={handleSaveNote} disabled={savingNote || !noteTitle.trim()}>
                {savingNote ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                {editingNote ? 'Save Changes' : 'Create Note'}
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}

      {/* Reminder Modal */}
      {showReminderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowReminderModal(false)}>
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{editingReminder ? 'Edit Reminder' : 'New Reminder'}</CardTitle>
                <button onClick={() => setShowReminderModal(false)} className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title</label>
                <Input
                  value={reminderTitle}
                  onChange={(e) => setReminderTitle(e.target.value)}
                  placeholder="Reminder title"
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description (optional)</label>
                <Textarea
                  value={reminderDescription}
                  onChange={(e) => setReminderDescription(e.target.value)}
                  placeholder="Add details..."
                  rows={3}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Due Date & Time</label>
                <Input
                  type="datetime-local"
                  value={reminderDueDate}
                  onChange={(e) => setReminderDueDate(e.target.value)}
                  className="w-full"
                />
              </div>
            </CardContent>
            <CardFooter className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowReminderModal(false)}>Cancel</Button>
              <Button onClick={handleSaveReminder} disabled={savingReminder || !reminderTitle.trim()}>
                {savingReminder ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                {editingReminder ? 'Save Changes' : 'Create Reminder'}
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}