import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check } from 'lucide-react';
import { db, handleFirestoreError, OperationType, signOutUser } from '../lib/firebase';
import type { ExperienceLevel, UserProfile } from '../types/career';

interface ProfileSettingsPageProps {
  userProfile: UserProfile | null;
}

export function ProfileSettingsPage({ userProfile }: ProfileSettingsPageProps) {
  const [name, setName] = useState(userProfile?.name || '');
  const [targetRole, setTargetRole] = useState(userProfile?.targetRole || '');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    userProfile?.experienceLevel || 'Mid-Level',
  );
  const [education, setEducation] = useState(userProfile?.education || '');
  const [skillsInput, setSkillsInput] = useState((userProfile?.skills || []).join(', '));
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setName(userProfile.name || '');
      setTargetRole(userProfile.targetRole || '');
      setExperienceLevel(userProfile.experienceLevel || 'Mid-Level');
      setEducation(userProfile.education || '');
      setSkillsInput((userProfile.skills || []).join(', '));
    }
  }, [userProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    setSaving(true);
    setSavedNotice(false);

    const parsedSkills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .slice(0, 40);

    try {
      await updateDoc(doc(db, 'users', userProfile.userId), {
        name: (name.trim() || userProfile.name).slice(0, 120),
        targetRole: targetRole.trim().slice(0, 120),
        experienceLevel,
        education: education.trim().slice(0, 200),
        skills: parsedSkills,
        updatedAt: serverTimestamp(),
      });
      setSavedNotice(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userProfile.userId}`);
    } finally {
      setSaving(false);
    }
  };

  if (!userProfile) return null;

  return (
    <div className="max-w-3xl space-y-6">
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-5"
      >
        <div className="border-b border-slate-800/80 pb-4">
          <h2 className="text-lg font-display font-semibold text-white">Career Profile</h2>
          <p className="text-xs text-slate-400 mt-1">
            Personalize your target role and background so mock interviews and roadmaps stay
            aligned.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Account Email</label>
            <input
              type="email"
              value={userProfile.email}
              disabled
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#080B13] border border-slate-800/60 text-slate-400 cursor-not-allowed"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Target Job Role</label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Full-Stack Engineer"
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Experience Level</label>
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="Student">Student / Intern</option>
              <option value="Junior">Junior (0–2 yrs)</option>
              <option value="Mid-Level">Mid-Level (2–5 yrs)</option>
              <option value="Senior">Senior (5+ yrs)</option>
              <option value="Staff">Staff / Lead</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Education / Degree</label>
          <input
            type="text"
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            placeholder="e.g. B.Tech Computer Science"
            className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1.5">
            Core Skills (comma-separated)
          </label>
          <input
            type="text"
            value={skillsInput}
            onChange={(e) => setSkillsInput(e.target.value)}
            placeholder="React, TypeScript, Node.js, PostgreSQL, Docker"
            className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          {savedNotice ? (
            <span className="text-xs text-emerald-400 inline-flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Profile saved to Firestore
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Account Session</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Signed in with Google · All data is encrypted and private to your account.
          </p>
        </div>
        <button
          type="button"
          onClick={() => signOutUser()}
          className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 cursor-pointer shrink-0"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
