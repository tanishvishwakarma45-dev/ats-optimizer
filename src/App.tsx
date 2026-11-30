import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './lib/firebase';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { JobMatcherPage } from './pages/JobMatcherPage';
import { MockInterviewPage } from './pages/MockInterviewPage';
import { OverviewPage } from './pages/OverviewPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { ResumeAnalyzerPage } from './pages/ResumeAnalyzerPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { StudyAssistantPage } from './pages/StudyAssistantPage';
import type {
  JobMatchRecord,
  LearningRoadmapRecord,
  MockInterviewRecord,
  QuizAttemptRecord,
  ResumeAnalysisRecord,
  ResumeRecord,
  StudyChatRecord,
  UserProfile,
  WorkspaceTab,
} from './types/career';

function getSeconds(ts: unknown): number {
  if (!ts) return Date.now() / 1000;
  if (ts instanceof Timestamp) return ts.seconds + ts.nanoseconds / 1e9;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds);
  }
  return 0;
}

function sortByDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => getSeconds(b.createdAt) - getSeconds(a.createdAt));
}

function CareerPilotApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [analyses, setAnalyses] = useState<ResumeAnalysisRecord[]>([]);
  const [jobMatches, setJobMatches] = useState<JobMatchRecord[]>([]);
  const [interviews, setInterviews] = useState<MockInterviewRecord[]>([]);
  const [chats, setChats] = useState<StudyChatRecord[]>([]);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmapRecord[]>([]);
  const [quizzes, setQuizzes] = useState<QuizAttemptRecord[]>([]);

  useEffect(() => {
    void testFirestoreConnection();
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const payload: Record<string, unknown> = {
              userId: firebaseUser.uid,
              name: (firebaseUser.displayName || 'CareerPilot Member').slice(0, 120),
              email: (firebaseUser.email || 'member@careerpilot.app').slice(0, 200),
              targetRole: 'Full-Stack Developer',
              experienceLevel: 'Mid-Level',
              skills: [],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (firebaseUser.photoURL) {
              payload.photoURL = firebaseUser.photoURL.slice(0, 500);
            }
            await setDoc(userRef, payload);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
        }
      } else {
        setUserProfile(null);
        setResumes([]);
        setAnalyses([]);
        setJobMatches([]);
        setInterviews([]);
        setChats([]);
        setRoadmaps([]);
        setQuizzes([]);
      }
    });

    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`),
    );

    const unsubResumes = onSnapshot(
      query(collection(db, 'resumes'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ResumeRecord, 'id'>),
        }));
        setResumes(sortByDesc(list));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'resumes'),
    );

    const unsubAnalyses = onSnapshot(
      query(collection(db, 'analyses'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ResumeAnalysisRecord, 'id'>),
        }));
        setAnalyses(sortByDesc(list));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'analyses'),
    );

    const unsubJobs = onSnapshot(
      query(collection(db, 'jobMatches'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<JobMatchRecord, 'id'>),
        }));
        setJobMatches(sortByDesc(list));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'jobMatches'),
    );

    const unsubInterviews = onSnapshot(
      query(collection(db, 'interviews'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MockInterviewRecord, 'id'>),
        }));
        setInterviews(sortByDesc(list));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'interviews'),
    );

    const unsubChats = onSnapshot(
      query(collection(db, 'chats'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudyChatRecord, 'id'>),
        }));
        setChats(
          [...list].sort((a, b) => getSeconds(b.updatedAt) - getSeconds(a.updatedAt)),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats'),
    );

    const unsubRoadmaps = onSnapshot(
      query(collection(db, 'roadmaps'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LearningRoadmapRecord, 'id'>),
        }));
        setRoadmaps(sortByDesc(list));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'roadmaps'),
    );

    const unsubQuizzes = onSnapshot(
      query(collection(db, 'quizzes'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<QuizAttemptRecord, 'id'>),
        }));
        setQuizzes(sortByDesc(list));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'quizzes'),
    );

    return () => {
      unsubProfile();
      unsubResumes();
      unsubAnalyses();
      unsubJobs();
      unsubInterviews();
      unsubChats();
      unsubRoadmaps();
      unsubQuizzes();
    };
  }, [authReady, user]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#070B14] text-slate-300 flex items-center justify-center">
        <div className="text-sm font-mono text-slate-400">Loading CareerPilot AI...</div>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  const activeResume = resumes.find((r) => r.isActive) ?? resumes[0];

  return (
    <WorkspaceLayout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      userProfile={userProfile}
      activeResumeName={activeResume?.fileName}
    >
      {activeTab === 'overview' && (
        <OverviewPage
          resumes={resumes}
          analyses={analyses}
          jobMatches={jobMatches}
          interviews={interviews}
          roadmaps={roadmaps}
          quizzes={quizzes}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'resume' && (
        <ResumeAnalyzerPage
          userId={user.uid}
          targetRole={userProfile?.targetRole}
          resumes={resumes}
          analyses={analyses}
        />
      )}

      {activeTab === 'jobs' && (
        <JobMatcherPage userId={user.uid} resumes={resumes} jobMatches={jobMatches} />
      )}

      {activeTab === 'interview' && (
        <MockInterviewPage
          userId={user.uid}
          targetRole={userProfile?.targetRole}
          activeResume={activeResume}
          interviews={interviews}
        />
      )}

      {activeTab === 'study' && (
        <StudyAssistantPage userId={user.uid} chats={chats} quizzes={quizzes} />
      )}

      {activeTab === 'roadmap' && (
        <RoadmapPage
          userId={user.uid}
          defaultRole={userProfile?.targetRole}
          experienceLevel={userProfile?.experienceLevel}
          analyses={analyses}
          jobMatches={jobMatches}
          roadmaps={roadmaps}
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsPage
          analyses={analyses}
          jobMatches={jobMatches}
          interviews={interviews}
          quizzes={quizzes}
        />
      )}

      {activeTab === 'settings' && <ProfileSettingsPage userProfile={userProfile} />}
    </WorkspaceLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CareerPilotApp />
    </ErrorBoundary>
  );
}
