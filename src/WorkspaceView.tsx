import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Cloud, Search, Mail, FileText, Loader2, ArrowLeft, RefreshCw, Send, MessageSquare, Presentation, Video, Trash2, Calendar, BookOpen } from 'lucide-react';
import { initAuth, googleSignIn, getAccessToken, logout } from './firebase';

export default function WorkspaceView({ onBack }: { onBack: () => void }) {
  const [needsAuth, setNeedsAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<any | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  
  const [activeTab, setActiveTab] = useState<'docs' | 'gmail' | 'chat' | 'slides' | 'meet' | 'classroom'>('classroom');
  
  // Docs state
  const [docs, setDocs] = useState<any[]>([]);
  const [isDocsLoading, setIsDocsLoading] = useState(false);

  // Slides state
  const [slides, setSlides] = useState<any[]>([]);
  const [isSlidesLoading, setIsSlidesLoading] = useState(false);
  
  // Gmail state
  const [emails, setEmails] = useState<any[]>([]);
  const [isEmailsLoading, setIsEmailsLoading] = useState(false);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Chat state
  const [spaces, setSpaces] = useState<any[]>([]);
  const [isSpacesLoading, setIsSpacesLoading] = useState(false);
  const [selectedSpace, setSelectedSpace] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Meet state
  const [meetSpaces, setMeetSpaces] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('nagaraj_meet_spaces');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isMeetCreating, setIsMeetCreating] = useState(false);
  const [meetAccessType, setMeetAccessType] = useState<'OPEN' | 'TRUSTED' | 'RESTRICTED'>('OPEN');
  const [meetingSubject, setMeetingSubject] = useState('');

  // Classroom state
  const [courses, setCourses] = useState<any[]>([]);
  const [isCoursesLoading, setIsCoursesLoading] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<any | null>(null);
  const [coursework, setCoursework] = useState<any[]>([]);
  const [isCourseworkLoading, setIsCourseworkLoading] = useState(false);

  useEffect(() => {
    initAuth(
      (user, t) => {
        setToken(t);
        setUser(user);
        setNeedsAuth(false);
      },
      () => {
        setNeedsAuth(true);
        setToken(null);
        setUser(null);
      }
    );
  }, []);

  useEffect(() => {
    if (token) {
      if (activeTab === 'docs') loadDocs();
      else if (activeTab === 'gmail') loadEmails();
      else if (activeTab === 'chat') loadSpaces();
      else if (activeTab === 'slides') loadSlides();
      else if (activeTab === 'classroom') loadCourses();
    }
  }, [activeTab, token]);

  const loadCourses = async () => {
    if (!token) return;
    setIsCoursesLoading(true);
    try {
      const res = await fetch('https://classroom.googleapis.com/v1/courses?studentId=me&courseStates=ACTIVE', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.courses) {
        setCourses(data.courses);
      } else {
        setCourses([]);
      }
    } catch (error) {
      console.error('Error loading courses:', error);
    } finally {
      setIsCoursesLoading(false);
    }
  };

  const loadCoursework = async (courseId: string) => {
    if (!token) return;
    setIsCourseworkLoading(true);
    try {
      const res = await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/courseWork`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.courseWork) {
        setCoursework(data.courseWork);
      } else {
        setCoursework([]);
      }
    } catch (error) {
      console.error('Error loading coursework:', error);
    } finally {
      setIsCourseworkLoading(false);
    }
  };

  const createMeetSpace = async () => {
    if (!token) return;
    setIsMeetCreating(true);
    try {
      const body = {
        config: {
          accessType: meetAccessType
        }
      };
      
      const res = await fetch('https://meet.googleapis.com/v1/spaces', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      
      const data = await res.json();
      if (data.name) {
        // Successful creation. Format code and uri cleanly.
        const newSpace = {
          id: data.name,
          meetingUri: data.meetingUri,
          meetingCode: data.meetingCode,
          accessType: data.config?.accessType || meetAccessType,
          subject: meetingSubject.trim() || 'Study Discussion Space',
          createdAt: new Date().toISOString()
        };
        const updated = [newSpace, ...meetSpaces];
        setMeetSpaces(updated);
        localStorage.setItem('nagaraj_meet_spaces', JSON.stringify(updated));
        setMeetingSubject('');
      } else {
        console.error('Unhandled response:', data);
        alert('Failed to create space. Please verify account permissions and try again.');
      }
    } catch (error) {
      console.error('Error creating Meet space:', error);
      alert('Error connecting to Google Meet API.');
    } finally {
      setIsMeetCreating(false);
    }
  };

  const deleteLocalMeetSpace = (id: string) => {
    const updated = meetSpaces.filter(s => s.id !== id);
    setMeetSpaces(updated);
    localStorage.setItem('nagaraj_meet_spaces', JSON.stringify(updated));
  };

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user' && !err?.message?.includes('INTERNAL ASSERTION FAILED')) {
        console.error('Login failed:', err);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const loadDocs = async () => {
    if (!token) return;
    setIsDocsLoading(true);
    try {
      // Load recent docs
      const res = await fetch('https://www.googleapis.com/drive/v3/files?q=mimeType="application/vnd.google-apps.document"&orderBy=modifiedTime desc&pageSize=10', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.files) {
        setDocs(data.files);
      }
    } catch (error) {
      console.error('Error loading docs:', error);
    } finally {
      setIsDocsLoading(false);
    }
  };

  const loadSlides = async () => {
    if (!token) return;
    setIsSlidesLoading(true);
    try {
      // Load recent slides
      const res = await fetch('https://www.googleapis.com/drive/v3/files?q=mimeType="application/vnd.google-apps.presentation"&orderBy=modifiedTime desc&pageSize=10', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.files) {
        setSlides(data.files);
      }
    } catch (error) {
      console.error('Error loading slides:', error);
    } finally {
      setIsSlidesLoading(false);
    }
  };

  const loadEmails = async () => {
    if (!token) return;
    setIsEmailsLoading(true);
    try {
      // Load recent emails
      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10&labelIds=INBOX', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.messages && data.messages.length > 0) {
        const emailDetails = await Promise.all(
          data.messages.map(async (msg: any) => {
            const mRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`, {
              headers: { Authorization: `Bearer ${token}` }
            });
            return mRes.json();
          })
        );
        setEmails(emailDetails);
      } else {
        setEmails([]);
      }
    } catch (error) {
      console.error('Error loading emails:', error);
    } finally {
      setIsEmailsLoading(false);
    }
  };

  const loadSpaces = async () => {
    if (!token) return;
    setIsSpacesLoading(true);
    try {
      const res = await fetch('https://chat.googleapis.com/v1/spaces', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.spaces) {
        setSpaces(data.spaces);
      } else {
        setSpaces([]);
      }
    } catch (error) {
      console.error('Error loading spaces:', error);
    } finally {
      setIsSpacesLoading(false);
    }
  };

  const loadMessages = async (spaceName: string) => {
    if (!token) return;
    setIsMessagesLoading(true);
    try {
      const res = await fetch(`https://chat.googleapis.com/v1/${spaceName}/messages?pageSize=20`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.messages) {
        setMessages(data.messages);
      } else {
        setMessages([]);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
    } finally {
      setIsMessagesLoading(false);
    }
  };

  const sendChatMessage = async () => {
    if (!token || !selectedSpace || !chatMessage.trim()) return;
    setIsSendingChat(true);
    try {
      await fetch(`https://chat.googleapis.com/v1/${selectedSpace.name}/messages`, {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text: chatMessage })
      });
      setChatMessage('');
      loadMessages(selectedSpace.name);
    } catch (error) {
      console.error('Error sending chat message:', error);
      alert('Failed to send message.');
    } finally {
      setIsSendingChat(false);
    }
  };

  const sendEmail = async () => {
    if (!token || !emailTo || !emailSubject || !emailBody) return;
    
    const confirmed = window.confirm(`Are you sure you want to send this email to ${emailTo}?`);
    if (!confirmed) return;

    setIsSending(true);
    try {
      const emailContent = `To: ${emailTo}\r\nSubject: ${emailSubject}\r\n\r\n${emailBody}`;
      const encodedEmail = btoa(emailContent).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      
      await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ raw: encodedEmail })
      });
      
      setEmailTo('');
      setEmailSubject('');
      setEmailBody('');
      alert('Email sent successfully!');
      loadEmails(); // refresh
    } catch (error) {
      console.error('Error sending email:', error);
      alert('Failed to send email.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto p-6"
    >
      <div className="flex items-center gap-4 mb-8">
        <button onClick={onBack} className="p-2 hover:bg-white rounded-full transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-3xl font-serif font-bold">Workspace Integrations</h1>
      </div>

      {needsAuth || !token ? (
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 text-center max-w-md mx-auto">
          <Cloud size={48} className="mx-auto text-indigo-500 mb-4" />
          <h2 className="text-xl font-bold mb-2">Connect Google Workspace</h2>
          <p className="text-slate-500 mb-6">Connect your Google account to access your Docs and Gmail directly from Nagaraj AI.</p>
          <button 
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="gsi-material-button w-full"
            style={{ backgroundColor: '#fff', border: '1px solid #dadce0', padding: '12px 24px', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {isLoggingIn ? <Loader2 className="animate-spin text-slate-500 mr-2" size={20} /> : (
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="mr-3" style={{ width: 20, height: 20 }}>
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                <path fill="none" d="M0 0h48v48H0z"></path>
              </svg>
            )}
            <span style={{ fontFamily: 'Roboto, arial, sans-serif', fontSize: '14px', fontWeight: 500, color: '#3c4043' }}>Sign in with Google</span>
          </button>
          <div className="mt-4 text-xs text-slate-400">
            If the login popup immediately closes, try opening this app in a new tab.
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white p-4 rounded-2xl flex items-center justify-between shadow-sm border border-slate-100">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 font-bold text-xl">
                {user?.displayName?.[0] || 'U'}
              </div>
              <div>
                <p className="font-bold">{user?.displayName}</p>
                <p className="text-sm text-slate-500">{user?.email}</p>
              </div>
            </div>
            <button 
              onClick={logout}
              className="text-red-500 hover:bg-red-50 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              Sign Out
            </button>
          </div>

          <div className="flex flex-wrap gap-4">
            <button 
              onClick={() => setActiveTab('classroom')}
              className={`flex-auto flex items-center justify-center gap-2 py-4 rounded-2xl font-bold transition-all border ${activeTab === 'classroom' ? 'bg-cyan-50 text-cyan-700 border-cyan-200' : 'bg-white text-slate-600 border-slate-100 hover:border-slate-300'}`}
            >
              <BookOpen size={20} />
              Classroom
            </button>
            <button 
              onClick={() => setActiveTab('meet')}
              className={`flex-auto flex items-center justify-center gap-2 py-4 rounded-2xl font-bold transition-all border ${activeTab === 'meet' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-white text-slate-600 border-slate-100 hover:border-slate-300'}`}
            >
              <Video size={20} />
              Google Meet
            </button>
            <button 
              onClick={() => setActiveTab('slides')}
              className={`flex-auto flex items-center justify-center gap-2 py-4 rounded-2xl font-bold transition-all border ${activeTab === 'slides' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-white text-slate-600 border-slate-100 hover:border-slate-300'}`}
            >
              <Presentation size={20} />
              Google Slides
            </button>
            <button 
              onClick={() => setActiveTab('docs')}
              className={`flex-auto flex items-center justify-center gap-2 py-4 rounded-2xl font-bold transition-all border ${activeTab === 'docs' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-white text-slate-600 border-slate-100 hover:border-slate-300'}`}
            >
              <FileText size={20} />
              Google Docs
            </button>
            <button 
              onClick={() => setActiveTab('gmail')}
              className={`flex-auto flex items-center justify-center gap-2 py-4 rounded-2xl font-bold transition-all border ${activeTab === 'gmail' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-white text-slate-600 border-slate-100 hover:border-slate-300'}`}
            >
              <Mail size={20} />
              Gmail
            </button>
            <button 
              onClick={() => setActiveTab('chat')}
              className={`flex-auto flex items-center justify-center gap-2 py-4 rounded-2xl font-bold transition-all border ${activeTab === 'chat' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-slate-600 border-slate-100 hover:border-slate-300'}`}
            >
              <MessageSquare size={20} />
              Google Chat
            </button>
          </div>

          {activeTab === 'meet' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Creator Card */}
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 md:col-span-1">
                <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2 mb-6">
                  <Video className="text-indigo-500" />
                  New Meeting
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Study Theme / Topic</label>
                    <input 
                      type="text" 
                      value={meetingSubject}
                      onChange={(e) => setMeetingSubject(e.target.value)}
                      placeholder="e.g. Physics Chapter 1 Prep"
                      className="w-full p-3 bg-slate-50 rounded-xl border-dashed border-2 border-slate-200 focus:border-indigo-400 focus:bg-white outline-none transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Access Control Policy</label>
                    <select
                      value={meetAccessType}
                      onChange={(e: any) => setMeetAccessType(e.target.value)}
                      className="w-full p-3 bg-slate-50 rounded-xl border-none text-sm focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="OPEN">OPEN (Anyone can join directly)</option>
                      <option value="TRUSTED">TRUSTED (Organization / Invited members)</option>
                      <option value="RESTRICTED">RESTRICTED (Only explicit invitees)</option>
                    </select>
                    <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                      Configures the Google Meet space moderation. Guests may need to ask for permission to join depending on the options.
                    </p>
                  </div>
                  <button 
                    onClick={createMeetSpace}
                    disabled={isMeetCreating}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    {isMeetCreating ? <Loader2 className="animate-spin" size={18} /> : <Video size={18} />}
                    {isMeetCreating ? 'Creating Space...' : 'Create Meet Space'}
                  </button>
                </div>
              </div>

              {/* Created/Recent list */}
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 md:col-span-2">
                <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2 mb-6">
                  <Calendar className="text-indigo-400" />
                  Your Live Study Rooms
                </h3>

                {meetSpaces.length > 0 ? (
                  <div className="space-y-4">
                    {meetSpaces.map((space) => (
                      <div 
                        key={space.id} 
                        className="p-5 bg-slate-50 rounded-2xl border border-slate-100 hover:border-indigo-150 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <p className="font-bold text-slate-800 text-base">{space.subject}</p>
                          <div className="flex flex-wrap gap-2 items-center text-xs">
                            <span className="bg-indigo-100 text-indigo-700 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider text-[10px]">
                              Code: {space.meetingCode}
                            </span>
                            <span className="bg-emerald-100 text-emerald-800 font-medium px-2 py-0.5 rounded-full text-[10px]">
                              {space.accessType} Access
                            </span>
                            <span className="text-slate-400 font-medium">
                              Created {new Date(space.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <a 
                            href={space.meetingUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-all shadow-sm flex items-center gap-1.5"
                          >
                            Join Call ↗
                          </a>
                          <button 
                            onClick={() => deleteLocalMeetSpace(space.id)}
                            className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                            title="Delete Room"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center">
                    <Video size={48} className="text-slate-200 mb-3" />
                    <p className="font-semibold text-slate-500 text-base">No live rooms created yet</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm">
                      Use the creator tool on the left to set up a real Google Meet space instantly! This link is shareable with peers.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'classroom' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[500px]">
              <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 flex flex-col md:col-span-1">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                    <BookOpen size={18} className="text-cyan-500" />
                    Courses
                  </h3>
                  <button onClick={loadCourses} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors">
                    <RefreshCw size={16} className={isCoursesLoading ? 'animate-spin' : ''} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2">
                  {isCoursesLoading ? (
                     <div className="py-8 flex justify-center">
                       <Loader2 className="animate-spin text-cyan-500" size={24} />
                     </div>
                  ) : courses.length > 0 ? (
                    courses.map((course: any) => (
                      <button 
                        key={course.id}
                        onClick={() => {
                          setSelectedCourse(course);
                          loadCoursework(course.id);
                        }}
                        className={`w-full text-left p-3 rounded-xl transition-all ${selectedCourse?.id === course.id ? 'bg-cyan-50 border-cyan-200 text-cyan-800 border' : 'hover:bg-slate-50 border border-transparent text-slate-700'}`}
                      >
                        <div className="font-bold truncate text-sm">{course.name}</div>
                        <div className="text-xs text-slate-500 truncate">{course.section || 'General'}</div>
                      </button>
                    ))
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-4">No active courses found.</p>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-3xl shadow-sm border border-slate-100 flex flex-col md:col-span-2 overflow-hidden">
                {selectedCourse ? (
                  <>
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                      <div>
                        <h3 className="font-bold text-slate-800">{selectedCourse.name}</h3>
                        <p className="text-xs text-slate-500">{selectedCourse.section}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <a 
                          href={selectedCourse.alternateLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shadow-sm"
                        >
                          Open in Classroom ↗
                        </a>
                        <button onClick={() => loadCoursework(selectedCourse.id)} className="p-2 text-slate-400 hover:text-cyan-600 rounded-full transition-colors">
                          <RefreshCw size={16} className={isCourseworkLoading ? 'animate-spin' : ''} />
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 bg-white">
                      {isCourseworkLoading ? (
                        <div className="flex flex-1 justify-center items-center">
                          <Loader2 className="animate-spin text-cyan-500" size={32} />
                        </div>
                      ) : coursework.length > 0 ? (
                        <div className="flex flex-col gap-3">
                          {coursework.map((work: any) => (
                            <a 
                              key={work.id}
                              href={work.alternateLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-4 rounded-2xl border border-slate-100 hover:border-cyan-200 bg-slate-50 hover:bg-cyan-50/30 transition-colors block"
                            >
                              <div className="flex justify-between items-start mb-2">
                                <h4 className="font-bold text-slate-800 text-sm">{work.title}</h4>
                                {work.dueDate && (
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600 bg-orange-100 px-2 py-0.5 rounded-sm">
                                    Due: {work.dueDate.month}/{work.dueDate.day}
                                  </span>
                                )}
                              </div>
                              {work.description && (
                                <p className="text-xs text-slate-500 line-clamp-2 mt-1">{work.description}</p>
                              )}
                            </a>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-1 items-center justify-center text-slate-400">
                          No coursework available.
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center text-slate-400 p-8 text-center">
                    <BookOpen size={48} className="text-slate-200 mb-4" />
                    <p className="font-medium text-slate-600">No Course Selected</p>
                    <p className="text-sm mt-2">Select a course to view assignments and materials.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'slides' && (
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2">
                  <Presentation className="text-amber-500" />
                  Your Slide Decks
                </h3>
                <button onClick={loadSlides} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors">
                  <RefreshCw size={18} className={isSlidesLoading ? 'animate-spin' : ''} />
                </button>
              </div>
              
              {isSlidesLoading ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="animate-spin text-amber-500" size={32} />
                </div>
              ) : slides.length > 0 ? (
                <div className="space-y-3">
                  {slides.map((slide: any) => (
                    <a 
                      key={slide.id}
                      href={`https://docs.google.com/presentation/d/${slide.id}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-amber-50 transition-colors border border-transparent hover:border-amber-100"
                    >
                      <div className="flex items-center gap-3">
                        <Presentation size={20} className="text-amber-500" />
                        <span className="font-medium text-slate-700">{slide.name}</span>
                      </div>
                      <span className="text-xs text-slate-400 font-medium">Open ↗</span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-center py-8">No slides found.</p>
              )}
            </div>
          )}

          {activeTab === 'docs' && (
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2">
                  <FileText className="text-blue-500" />
                  Your Study Documents
                </h3>
                <button onClick={loadDocs} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors">
                  <RefreshCw size={18} className={isDocsLoading ? 'animate-spin' : ''} />
                </button>
              </div>
              
              {isDocsLoading ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="animate-spin text-blue-500" size={32} />
                </div>
              ) : docs.length > 0 ? (
                <div className="space-y-3">
                  {docs.map((doc: any) => (
                    <a 
                      key={doc.id}
                      href={`https://docs.google.com/document/d/${doc.id}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-blue-50 transition-colors border border-transparent hover:border-blue-100"
                    >
                      <div className="flex items-center gap-3">
                        <FileText size={20} className="text-blue-500" />
                        <span className="font-medium text-slate-700">{doc.name}</span>
                      </div>
                      <span className="text-xs text-slate-400 font-medium">Open ↗</span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-center py-8">No documents found.</p>
              )}
            </div>
          )}

          {activeTab === 'gmail' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2 mb-6">
                  <Mail className="text-red-500" />
                  Ask a Teacher / Peer
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">To</label>
                    <input 
                      type="email" 
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                      placeholder="teacher@school.com"
                      className="w-full p-3 bg-slate-50 rounded-xl border-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Subject</label>
                    <input 
                      type="text" 
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder="Question about Physics Chapter 2"
                      className="w-full p-3 bg-slate-50 rounded-xl border-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Message</label>
                    <textarea 
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      placeholder="Hello, could you help me understand..."
                      className="w-full p-3 bg-slate-50 rounded-xl border-none focus:ring-2 focus:ring-red-500 min-h-[120px] resize-none"
                    />
                  </div>
                  <button 
                    onClick={sendEmail}
                    disabled={isSending || !emailTo || !emailSubject || !emailBody}
                    className="w-full bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
                  >
                    {isSending ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}
                    {isSending ? 'Sending...' : 'Send Message'}
                  </button>
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2">
                    <Search className="text-slate-400" />
                    Recent Inbox
                  </h3>
                  <button onClick={loadEmails} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors">
                    <RefreshCw size={18} className={isEmailsLoading ? 'animate-spin' : ''} />
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto min-h-[300px]">
                  {isEmailsLoading ? (
                    <div className="h-full flex items-center justify-center">
                      <Loader2 className="animate-spin text-slate-400" size={32} />
                    </div>
                  ) : emails.length > 0 ? (
                    <div className="space-y-3">
                      {emails.map((email: any) => {
                        const subjectHeader = email.payload?.headers?.find((h: any) => h.name === 'Subject');
                        const fromHeader = email.payload?.headers?.find((h: any) => h.name === 'From');
                        return (
                          <div key={email.id} className="p-4 bg-slate-50 rounded-xl hover:bg-red-50 transition-colors cursor-pointer border border-transparent hover:border-red-100">
                            <p className="font-bold text-sm text-slate-800 truncate">{subjectHeader?.value || '(No Subject)'}</p>
                            <p className="text-xs text-slate-500 truncate mt-1">{fromHeader?.value}</p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-400">
                      No recent emails.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'chat' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[500px]">
              <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 flex flex-col md:col-span-1">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                    <MessageSquare size={18} className="text-emerald-500" />
                    Spaces
                  </h3>
                  <button onClick={loadSpaces} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors">
                    <RefreshCw size={16} className={isSpacesLoading ? 'animate-spin' : ''} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2">
                  {isSpacesLoading ? (
                     <div className="py-8 flex justify-center">
                       <Loader2 className="animate-spin text-emerald-500" size={24} />
                     </div>
                  ) : spaces.length > 0 ? (
                    spaces.map((space: any) => (
                      <button 
                        key={space.name}
                        onClick={() => {
                          setSelectedSpace(space);
                          loadMessages(space.name);
                        }}
                        className={`w-full text-left p-3 rounded-xl transition-all ${selectedSpace?.name === space.name ? 'bg-emerald-50 border-emerald-200 text-emerald-800 border' : 'hover:bg-slate-50 border border-transparent text-slate-700'}`}
                      >
                        <div className="font-bold truncate text-sm">{space.displayName || 'Direct Message'}</div>
                        <div className="text-xs text-slate-500 truncate">{space.spaceType || ''}</div>
                      </button>
                    ))
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-4">No spaces found.</p>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-3xl shadow-sm border border-slate-100 flex flex-col md:col-span-2 overflow-hidden">
                {selectedSpace ? (
                  <>
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                      <div>
                        <h3 className="font-bold text-slate-800">{selectedSpace.displayName || 'Direct Message'}</h3>
                        <p className="text-xs text-slate-500">{selectedSpace.spaceType}</p>
                      </div>
                      <button onClick={() => loadMessages(selectedSpace.name)} className="p-2 text-slate-400 hover:text-emerald-600 rounded-full transition-colors">
                        <RefreshCw size={16} className={isMessagesLoading ? 'animate-spin' : ''} />
                      </button>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 bg-white">
                      {isMessagesLoading ? (
                        <div className="flex flex-1 justify-center items-center">
                          <Loader2 className="animate-spin text-emerald-500" size={32} />
                        </div>
                      ) : messages.length > 0 ? (
                        <div className="flex flex-col gap-4 justify-end min-h-full">
                          {[...messages].reverse().map((msg: any) => (
                            <div key={msg.name} className={`max-w-[80%] p-3 rounded-2xl ${msg.sender?.type === 'BOT' ? 'bg-slate-100 rounded-tl-sm self-start' : 'bg-emerald-50 text-emerald-900 rounded-tr-sm self-end'}`}>
                              {msg.sender?.displayName && (
                                <div className="text-[10px] font-bold uppercase tracking-wider mb-1 opacity-50">{msg.sender.displayName}</div>
                              )}
                              <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-1 items-center justify-center text-slate-400">
                          No messages yet. Send one below!
                        </div>
                      )}
                    </div>

                    <div className="p-4 bg-white border-t border-slate-100">
                      <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-2xl border border-slate-200 focus-within:ring-2 focus-within:ring-emerald-500 transition-shadow">
                        <input 
                          type="text" 
                          value={chatMessage}
                          onChange={(e) => setChatMessage(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') sendChatMessage();
                          }}
                          placeholder="Message..."
                          className="flex-1 bg-transparent border-none focus:ring-0 p-2 text-sm"
                        />
                        <button 
                          onClick={sendChatMessage}
                          disabled={isSendingChat || !chatMessage.trim()}
                          className="p-2 bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 disabled:opacity-50 transition-colors"
                        >
                          {isSendingChat ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center text-slate-400 p-8 text-center">
                    <MessageSquare size={48} className="text-slate-200 mb-4" />
                    <p className="font-medium text-slate-600">No Space Selected</p>
                    <p className="text-sm mt-2">Select a space from the list to view or send messages.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
