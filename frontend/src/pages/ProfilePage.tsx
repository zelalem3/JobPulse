import React, { useState, useEffect } from 'react';
import {
  User,
  Briefcase,
  MapPin,
  Mail,
  Save,
  Lock,
  Plus,
  X,
  Sparkles,
  ShieldCheck,
  Zap,

  Globe,
  DollarSign,
  FileText,
  Upload,
  Trash2,
} from 'lucide-react';

import {
  Send,
  Bell,
  Target,
  Smartphone,
  Link2,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";
import api from '../services/axios';
import Spinner from '../components/Spinner';
import ProfileCollectionsEditor, {
  type ProfileCollections,
} from '../components/profile/ProfileCollectionsEditor';

type EmploymentType =
  | 'full_time'
  | 'part_time'
  | 'contract'
  | 'internship'
  | 'temporary'
  | 'freelance';

interface ProfileData extends ProfileCollections {
  headline?: string | null;
  bio?: string | null;
  experience_level?: string | null;
  years_of_experience?: number | null;
  location?: string | null;
  phone?: string | null;
  work_preference?: string | null;
  expected_salary_min?: number | null;
  expected_salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  availability?: string | null;
  notice_period?: string | null;
  open_to_work?: boolean;
  authorized_to_work?: boolean | null;
  requires_sponsorship?: boolean | null;
  willing_to_relocate?: boolean | null;
  preferred_locations: string[];
  employment_types: EmploymentType[];
  cover_letter?: string | null;
  github_url?: string | null;
  linkedin_url?: string | null;
  portfolio_url?: string | null;
  resume_path?: string | null;
}

interface UserProfile {
  id?: number;
  name: string;
  role?: string;
  email: string;
  skills: string[];
  telegram_username?: string | null;
  telegram_chat_id?: string | number | null;
  telegram_connected_at?: string | null;
  telegram_enabled?: boolean;
  profile: ProfileData;
}

const emptyProfile: ProfileData = {
  headline: '',
  bio: '',
  experience_level: '',
  years_of_experience: null,
  location: '',
  phone: '',
  work_preference: '',
  expected_salary_min: null,
  expected_salary_max: null,
  salary_currency: '',
  salary_period: '',
  availability: '',
  notice_period: '',
  open_to_work: true,
  authorized_to_work: null,
  requires_sponsorship: null,
  willing_to_relocate: null,
  preferred_locations: [],
  employment_types: [],
  cover_letter: '',
  work_experience: [],
  education: [],
  projects: [],
  certifications: [],
  languages: [],
  github_url: '',
  linkedin_url: '',
  portfolio_url: '',
  resume_path: '',
};

const employmentTypeOptions: { value: EmploymentType; label: string }[] = [
  { value: 'full_time', label: 'Full-time' },
  { value: 'part_time', label: 'Part-time' },
  { value: 'contract', label: 'Contract' },
  { value: 'internship', label: 'Internship' },
  { value: 'temporary', label: 'Temporary' },
  { value: 'freelance', label: 'Freelance' },
];

export default function Profile() {

  
  const [activeTab, setActiveTab] = useState<'info' | 'security' | 'telegram'>('info');
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [profile, setProfile] = useState<UserProfile>({
    name: '',
    role: '',
    email: '',
    skills: [],
    telegram_username: null,
    telegram_chat_id: null,
    telegram_connected_at: null,
    telegram_enabled: false,
    profile: { ...emptyProfile },
  });

  const [newSkill, setNewSkill] = useState('');

  // Password state
  const [passwords, setPasswords] = useState({
    current_password: '',
    password: '',
    password_confirmation: '',
  });
  const [passLoading, setPassLoading] = useState(false);
  const [passMessage, setPassMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [resumeUploading, setResumeUploading] = useState(false);
  const [resumeMessage, setResumeMessage] = useState<string | null>(null);


  const [user, setUser] = useState<any>(null);

useEffect(() => {
  const fetchProfile = async () => {
    try {
      const response = await api.get("api/profile");
      setUser(response.data);
    } catch (error) {
      console.error("Failed to fetch profile:", error);
    }
  };

  fetchProfile();
}, []);
  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/profile');
      const data = res.data.user ?? res.data;

      const formattedSkills = Array.isArray(data.skills)
        ? data.skills.map((skill: any) =>
            typeof skill === 'object' && skill !== null ? skill.name : skill
          )
        : [];

      const profileData = data.profile ?? {};

      setProfile({
        id: data.id,
        name: data.name || '',
        role: data.role || '',
        email: data.email || '',
        skills: formattedSkills,
        telegram_username: data.telegram_username ?? null,
        telegram_chat_id: data.telegram_chat_id ?? null,
        telegram_connected_at: data.telegram_connected_at ?? null,
        telegram_enabled: data.telegram_enabled ?? false,
        profile: {
          headline: profileData.headline ?? '',
          bio: profileData.bio ?? data.bio ?? '',
          experience_level: profileData.experience_level ?? '',
          years_of_experience: profileData.years_of_experience ?? null,
          location: profileData.location ?? data.location ?? '',
          phone: profileData.phone ?? '',
          work_preference: profileData.work_preference ?? '',
          expected_salary_min: profileData.expected_salary_min ?? null,
          expected_salary_max: profileData.expected_salary_max ?? null,
          salary_currency: profileData.salary_currency ?? '',
          salary_period: profileData.salary_period ?? '',
          availability: profileData.availability ?? '',
          notice_period: profileData.notice_period ?? '',
          open_to_work: profileData.open_to_work ?? true,
          authorized_to_work: profileData.authorized_to_work ?? null,
          requires_sponsorship: profileData.requires_sponsorship ?? null,
          willing_to_relocate: profileData.willing_to_relocate ?? null,
          preferred_locations: profileData.preferred_locations ?? [],
          employment_types: profileData.employment_types ?? [],
          cover_letter: profileData.cover_letter ?? '',
          work_experience: profileData.work_experience ?? [],
          education: profileData.education ?? [],
          projects: profileData.projects ?? [],
          certifications: profileData.certifications ?? [],
          languages: profileData.languages ?? [],
          github_url: profileData.github_url ?? '',
          linkedin_url: profileData.linkedin_url ?? '',
          portfolio_url: profileData.portfolio_url ?? '',
          resume_path: profileData.resume_path ?? '',
        },
      });
    } catch (err: any) {
      console.error('Error fetching profile:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to load profile.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUserChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfile((prev) => ({ ...prev, [name]: value }));
  };

  const handleProfileChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const finalValue = type === 'number' ? (value === '' ? null : Number(value)) : value;

    setProfile((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        [name]: finalValue,
      },
    }));
  };

  const handleProfileCollectionChange = <K extends keyof ProfileCollections,>(
    key: K,
    entries: ProfileCollections[K],
  ) => {
    setProfile((previous) => ({
      ...previous,
      profile: { ...previous.profile, [key]: entries },
    }));
  };

  const handleEmploymentTypeChange = (
    type: EmploymentType,
    checked: boolean,
  ) => {
    setProfile((previous) => {
      const current = previous.profile.employment_types ?? [];
      const employment_types = checked
        ? Array.from(new Set([...current, type]))
        : current.filter((value) => value !== type);
      return {
        ...previous,
        profile: { ...previous.profile, employment_types },
      };
    });
  };

  const handlePreferredLocationsChange = (value: string) => {
    const preferred_locations = Array.from(
      new Set(value.split(',').map((location) => location.trim()).filter(Boolean)),
    );
    setProfile((previous) => ({
      ...previous,
      profile: { ...previous.profile, preferred_locations },
    }));
  };

  const handleNullableBooleanChange = (
    field: 'authorized_to_work' | 'requires_sponsorship' | 'willing_to_relocate',
    value: string,
  ) => {
    const nextValue = value === '' ? null : value === 'yes';
    setProfile((previous) => ({
      ...previous,
      profile: { ...previous.profile, [field]: nextValue },
    }));
  };

  const handleAddSkill = () => {
    const skill = newSkill.trim();
    if (!skill || profile.skills.includes(skill)) {
      setNewSkill('');
      return;
    }
    setProfile((prev) => ({
      ...prev,
      skills: [...prev.skills, skill],
    }));
    setNewSkill('');
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setProfile((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skillToRemove),
    }));
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setPasswords((prev) => ({ ...prev, [name]: value }));
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';

    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setResumeMessage('Choose a CV smaller than 5 MB.');
      return;
    }

    const formData = new FormData();
    formData.append('resume', file);

    try {
      setResumeUploading(true);
      setResumeMessage(null);
      const response = await api.post('/api/profile/resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setProfile((previous) => ({
        ...previous,
        profile: {
          ...previous.profile,
          resume_path: response.data.resume_path,
        },
      }));
      setResumeMessage('CV uploaded and stored privately.');
    } catch (error: any) {
      console.error('Error uploading CV:', error);
      setResumeMessage(
        error.response?.data?.message || 'Failed to upload your CV.'
      );
    } finally {
      setResumeUploading(false);
    }
  };

  const handleResumeDelete = async () => {
    if (!window.confirm('Remove your saved CV?')) return;

    try {
      setResumeUploading(true);
      setResumeMessage(null);
      await api.delete('/api/profile/resume');
      setProfile((previous) => ({
        ...previous,
        profile: { ...previous.profile, resume_path: null },
      }));
      setResumeMessage('CV removed.');
    } catch (error: any) {
      console.error('Error removing CV:', error);
      setResumeMessage(
        error.response?.data?.message || 'Failed to remove your CV.'
      );
    } finally {
      setResumeUploading(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      setSaving(true);
      setMessage(null);

      const payload = {
        name: profile.name,
        email: profile.email,
        role: profile.role,
        skills: profile.skills,
        // Profile fields
        headline: profile.profile.headline,
        bio: profile.profile.bio,
        experience_level: profile.profile.experience_level,
        years_of_experience: profile.profile.years_of_experience,
        location: profile.profile.location,
        phone: profile.profile.phone,
        work_preference: profile.profile.work_preference,
        expected_salary_min: profile.profile.expected_salary_min,
        expected_salary_max: profile.profile.expected_salary_max,
        salary_currency: profile.profile.salary_currency,
        salary_period: profile.profile.salary_period,
        availability: profile.profile.availability,
        notice_period: profile.profile.notice_period,
        open_to_work: profile.profile.open_to_work,
        authorized_to_work: profile.profile.authorized_to_work,
        requires_sponsorship: profile.profile.requires_sponsorship,
        willing_to_relocate: profile.profile.willing_to_relocate,
        preferred_locations: profile.profile.preferred_locations,
        employment_types: profile.profile.employment_types,
        cover_letter: profile.profile.cover_letter,
        work_experience: profile.profile.work_experience,
        education: profile.profile.education,
        projects: profile.profile.projects,
        certifications: profile.profile.certifications,
        languages: profile.profile.languages,
        github_url: profile.profile.github_url,
        linkedin_url: profile.profile.linkedin_url,
        portfolio_url: profile.profile.portfolio_url,
      };

      const res = await api.put('/api/profile', payload);
      const savedUser = res.data.user;

      const updatedSkills = savedUser?.skills
        ? savedUser.skills.map((s: any) => (typeof s === 'object' && s !== null ? s.name : s))
        : profile.skills;

      setProfile((prev) => ({
        ...prev,
        skills: updatedSkills,
        profile: {
          ...prev.profile,
          ...(savedUser?.profile ?? {}),
        },
      }));

      setMessage({ type: 'success', text: res.data.message || 'Profile updated successfully!' });
      setIsEditing(false);
    } catch (err: any) {
      console.error('Error updating profile:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setPassLoading(true);
      setPassMessage(null);
      const res = await api.put('/api/profile/password', passwords);
      setPassMessage({ type: 'success', text: res.data.message || 'Password updated successfully!' });
      setPasswords({ current_password: '', password: '', password_confirmation: '' });
    } catch (err: any) {
      console.error('Error updating password:', err);
      setPassMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update password.',
      });
    } finally {
      setPassLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Spinner size="lg" label="Loading your profile..." card />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8 font-sans selection:bg-emerald-900 selection:text-white">
      <div className="max-w-4xl mx-auto space-y-8">

        {/* Feedback */}
        {message && (
          <div
            className={`p-4 rounded-2xl text-sm font-bold flex items-center gap-3 backdrop-blur-xl shadow-xl ${
              message.type === 'success'
                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/80'
                : 'bg-rose-950/80 text-rose-300 border border-rose-800/80'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                message.type === 'success' ? 'bg-emerald-400' : 'bg-rose-400'
              } animate-ping`}
            />
            {message.text}
          </div>
        )}

        {/* Header Card */}
        <div className="bg-gradient-to-br from-slate-900/80 via-slate-900/60 to-emerald-950/30 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-800/80 overflow-hidden relative">
          <div className="h-40 bg-gradient-to-r from-emerald-950/50 via-blue-950/40 to-slate-900 relative border-b border-slate-800/80">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(16,185,129,0.1),transparent)]" />
          </div>

          <div className="px-8 pb-8 relative flex flex-col sm:flex-row items-start sm:items-end gap-6 -mt-16">
            <div className="w-32 h-32 rounded-3xl bg-slate-900 border-4 border-slate-950 shadow-2xl flex items-center justify-center text-emerald-400">
              <User size={60} className="text-emerald-400" />
            </div>

            <div className="flex-1 pt-4 sm:pt-0">
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-black tracking-tight text-white">{profile.name || 'Your Name'}</h1>
                <span className="px-3 py-1 bg-emerald-950/80 border border-emerald-800/60 text-emerald-300 text-xs font-black rounded-full flex items-center gap-1">
                  <Zap size={12} className="text-emerald-400" /> Pro Member
                </span>
              </div>
              <p className="text-slate-400 font-semibold mt-1">
                {profile.profile.headline || profile.role || 'Add a headline'}
              </p>

              <div className="flex flex-wrap items-center gap-6 mt-3 text-sm text-slate-400 font-medium">
                <span className="flex items-center gap-1.5">
                  <MapPin size={16} className="text-emerald-500" />
                  {profile.profile.location || 'Add location'}
                </span>
                <span className="flex items-center gap-1.5">
                  <Mail size={16} className="text-emerald-500" />
                  {profile.email}
                </span>
              </div>
            </div>

            {activeTab === 'info' && (
              <button
                type="button"
                onClick={() => {
                  if (isEditing) {
                    handleSaveProfile();
                  } else {
                    setIsEditing(true);
                  }
                }}
                disabled={saving}
                className={`px-6 py-3 rounded-2xl text-sm font-black transition-all duration-300 shadow-xl flex items-center gap-2 ${
                  isEditing
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-500/40'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800'
                }`}
              >
                {isEditing ? (
                  <>
                    <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
                  </>
                ) : (
                  'Edit Profile'
                )}
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800/80 gap-8">
          {(['info', 'telegram', 'security'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`pb-4 text-sm font-bold border-b-2 transition-all duration-300 flex items-center gap-2 ${
                activeTab === tab
                  ? 'border-emerald-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab === 'security' && <Lock size={16} />}
              {tab === 'info' && 'Account Details'}
              {tab === 'telegram' && 'Telegram Alerts'}
              {tab === 'security' && 'Security'}
            </button>
          ))}
        </div>

        {/* ===================== ACCOUNT DETAILS TAB ===================== */}
        {activeTab === 'info' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2 space-y-6">
              {/* About + Basic Info */}
              <div className="bg-slate-900/60 backdrop-blur-xl rounded-3xl p-8 shadow-2xl border border-slate-800/80 space-y-6">
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <Sparkles size={18} className="text-emerald-400" /> About Me
                </h3>

                {isEditing ? (
                  <textarea
                    name="bio"
                    value={profile.profile.bio || ''}
                    onChange={handleProfileChange}
                    rows={4}
                    className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-2xl focus:ring-1 focus:ring-emerald-500 text-slate-200 outline-none resize-none"
                  />
                ) : (
                  <p className="text-slate-300 leading-relaxed text-sm bg-slate-950/40 p-4 rounded-2xl border border-slate-800/50">
                    {profile.profile.bio || 'No bio provided yet.'}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      Full Name
                    </label>
                    <input
                      type="text"
                      name="name"
                      disabled={!isEditing}
                      value={profile.name}
                      onChange={handleUserChange}
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      Email Address
                    </label>
                    <input
                      type="email"
                      name="email"
                      disabled={!isEditing}
                      value={profile.email}
                      onChange={handleUserChange}
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      Headline
                    </label>
                    <input
                      type="text"
                      name="headline"
                      disabled={!isEditing}
                      value={profile.profile.headline || ''}
                      onChange={handleProfileChange}
                      placeholder="e.g. Senior Laravel Developer"
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      Location
                    </label>
                    <input
                      type="text"
                      name="location"
                      disabled={!isEditing}
                      value={profile.profile.location || ''}
                      onChange={handleProfileChange}
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      Phone
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      disabled={!isEditing}
                      value={profile.profile.phone || ''}
                      onChange={handleProfileChange}
                      autoComplete="tel"
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      Experience Level
                    </label>
                    <select
                      name="experience_level"
                      disabled={!isEditing}
                      value={profile.profile.experience_level || ''}
                      onChange={handleProfileChange}
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    >
                      <option value="">Select level</option>
                      <option value="junior">Junior</option>
                      <option value="mid">Mid-level</option>
                      <option value="senior">Senior</option>
                      <option value="lead">Lead</option>
                      <option value="principal">Principal</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      Years of Experience
                    </label>
                    <input
                      type="number"
                      name="years_of_experience"
                      disabled={!isEditing}
                      value={profile.profile.years_of_experience ?? ''}
                      onChange={handleProfileChange}
                      min={0}
                      max={60}
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    />
                  </div>
                </div>

                <div className="bg-slate-900/60 backdrop-blur-xl rounded-3xl p-8 shadow-2xl border border-slate-800/80 space-y-4">
                  <h3 className="text-lg font-black text-white flex items-center gap-2">
                    <FileText size={18} className="text-emerald-400" /> CV for applications
                  </h3>
                  <p className="text-sm text-slate-400">
                    Store a PDF, DOC, or DOCX privately. Auto-apply uses this file
                    only when an application form requests a CV.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500">
                      <Upload size={16} />
                      {resumeUploading ? 'Working...' : profile.profile.resume_path ? 'Replace CV' : 'Upload CV'}
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        onChange={handleResumeUpload}
                        disabled={resumeUploading}
                        className="sr-only"
                      />
                    </label>
                    {profile.profile.resume_path && (
                      <>
                        <span className="text-xs font-semibold text-emerald-300">
                          CV saved
                        </span>
                        <button
                          type="button"
                          onClick={handleResumeDelete}
                          disabled={resumeUploading}
                          className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 px-4 py-2.5 text-sm font-bold text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                        >
                          <Trash2 size={15} /> Remove
                        </button>
                      </>
                    )}
                  </div>
                  {resumeMessage && (
                    <p role="status" className="text-sm text-slate-300">
                      {resumeMessage}
                    </p>
                  )}
                </div>
              </div>

              {/* Links & Preferences */}
              <div className="bg-slate-900/60 backdrop-blur-xl rounded-3xl p-8 shadow-2xl border border-slate-800/80 space-y-6">
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <Globe size={18} className="text-emerald-400" /> Links & Preferences
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      GitHub
                    </label>
                    <input
                      type="url"
                      name="github_url"
                      disabled={!isEditing}
                      value={profile.profile.github_url || ''}
                      onChange={handleProfileChange}
                      placeholder="https://github.com/username"
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      LinkedIn
                    </label>
                    <input
                      type="url"
                      name="linkedin_url"
                      disabled={!isEditing}
                      value={profile.profile.linkedin_url || ''}
                      onChange={handleProfileChange}
                      placeholder="https://linkedin.com/in/username"
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      Portfolio
                    </label>
                    <input
                      type="url"
                      name="portfolio_url"
                      disabled={!isEditing}
                      value={profile.profile.portfolio_url || ''}
                      onChange={handleProfileChange}
                      placeholder="https://yourportfolio.com"
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                      Work Preference
                    </label>
                    <select
                      name="work_preference"
                      disabled={!isEditing}
                      value={profile.profile.work_preference || ''}
                      onChange={handleProfileChange}
                      className="w-full px-4 py-3 bg-slate-950/80 disabled:bg-slate-950/40 disabled:text-slate-400 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                    >
                      <option value="">Any</option>
                      <option value="remote">Remote</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="onsite">Onsite</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Skills Sidebar */}
            <div className="space-y-6">
              <div className="bg-slate-900/60 backdrop-blur-xl rounded-3xl p-8 shadow-2xl border border-slate-800/80 space-y-5">
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <Briefcase size={18} className="text-emerald-400" /> Skills
                </h3>

                {isEditing && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add a skill (e.g. React)"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSkill();
                        }
                      }}
                      className="flex-1 px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-2xl text-sm font-semibold text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddSkill}
                      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-black"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {profile.skills.length > 0 ? (
                    profile.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-3.5 py-1.5 bg-emerald-950/60 text-emerald-300 text-xs font-bold rounded-xl border border-emerald-800/60 flex items-center gap-2"
                      >
                        {skill}
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSkill(skill)}
                            className="text-emerald-400 hover:text-rose-400"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </span>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 font-semibold italic">No skills added yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <section className="mt-8 space-y-6 rounded-3xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-xl sm:p-8">
            <div>
              <h3 className="text-lg font-black text-white">
                Application Details
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Optional answers for common application questions. Leave anything
                blank if you do not want to save it. Demographic data, date of
                birth, government IDs, and references are not collected here.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                <span>Minimum expected salary</span>
                <input
                  type="number"
                  name="expected_salary_min"
                  min={0}
                  disabled={!isEditing}
                  value={profile.profile.expected_salary_min ?? ''}
                  onChange={handleProfileChange}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                />
              </label>

              <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                <span>Maximum expected salary</span>
                <input
                  type="number"
                  name="expected_salary_max"
                  min={0}
                  disabled={!isEditing}
                  value={profile.profile.expected_salary_max ?? ''}
                  onChange={handleProfileChange}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                />
              </label>

              <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                <span>Salary currency (3-letter code)</span>
                <input
                  type="text"
                  name="salary_currency"
                  maxLength={3}
                  disabled={!isEditing}
                  value={profile.profile.salary_currency || ''}
                  onChange={handleProfileChange}
                  placeholder="ETB"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold uppercase text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                />
              </label>

              <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                <span>Salary period</span>
                <select
                  name="salary_period"
                  disabled={!isEditing}
                  value={profile.profile.salary_period || ''}
                  onChange={handleProfileChange}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                >
                  <option value="">Not specified</option>
                  <option value="yearly">Yearly</option>
                  <option value="monthly">Monthly</option>
                  <option value="hourly">Hourly</option>
                </select>
              </label>

              <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                <span>Availability / earliest start</span>
                <input
                  type="text"
                  name="availability"
                  disabled={!isEditing}
                  value={profile.profile.availability || ''}
                  onChange={handleProfileChange}
                  placeholder="Immediately, or a date"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                />
              </label>

              <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                <span>Notice period</span>
                <input
                  type="text"
                  name="notice_period"
                  disabled={!isEditing}
                  value={profile.profile.notice_period || ''}
                  onChange={handleProfileChange}
                  placeholder="e.g. 2 weeks"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                />
              </label>

              <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400 sm:col-span-2 lg:col-span-3">
                <span>Preferred work locations</span>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={(profile.profile.preferred_locations || []).join(', ')}
                  onChange={(event) => handlePreferredLocationsChange(event.target.value)}
                  placeholder="Addis Ababa, Remote, Nairobi"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                />
              </label>

              <div className="space-y-3 sm:col-span-2 lg:col-span-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Employment types
                </p>
                <div className="flex flex-wrap gap-3">
                  {employmentTypeOptions.map((option) => (
                    <label
                      key={option.value}
                      className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-300"
                    >
                      <input
                        type="checkbox"
                        checked={(profile.profile.employment_types || []).includes(option.value)}
                        disabled={!isEditing}
                        onChange={(event) => handleEmploymentTypeChange(option.value, event.target.checked)}
                        className="h-4 w-4 accent-emerald-500"
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </div>

              {([
                ['authorized_to_work', 'Authorized to work in target job country'],
                ['requires_sponsorship', 'Require visa sponsorship'],
                ['willing_to_relocate', 'Willing to relocate'],
              ] as const).map(([field, label]) => (
                <label
                  key={field}
                  className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400"
                >
                  <span>{label}</span>
                  <select
                    disabled={!isEditing}
                    value={
                      profile.profile[field] == null
                        ? ''
                        : profile.profile[field]
                          ? 'yes'
                          : 'no'
                    }
                    onChange={(event) => handleNullableBooleanChange(field, event.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                  >
                    <option value="">Not specified</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </label>
              ))}

              <label className="flex items-center gap-3 text-sm text-slate-300 sm:col-span-2 lg:col-span-3">
                <input
                  type="checkbox"
                  name="open_to_work"
                  checked={profile.profile.open_to_work ?? true}
                  disabled={!isEditing}
                  onChange={(event) =>
                    setProfile((previous) => ({
                      ...previous,
                      profile: { ...previous.profile, open_to_work: event.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
                Open to work
              </label>

              <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400 sm:col-span-2 lg:col-span-3">
                <span>Reusable cover letter / application statement</span>
                <textarea
                  name="cover_letter"
                  rows={5}
                  disabled={!isEditing}
                  value={profile.profile.cover_letter || ''}
                  onChange={handleProfileChange}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                />
              </label>
            </div>
          </section>

          <ProfileCollectionsEditor
            editing={isEditing}
            values={profile.profile}
            onChange={handleProfileCollectionChange}
          />
          </>
        )}

        
                
        {/* ===================== TELEGRAM TAB ===================== */}
        {activeTab === "telegram" && (() => {
          const isTelegramConnected = Boolean(
            user?.telegram_username || user?.telegram_chat_id
          );

          const botUsername = "JobPulse1bot";

          const telegramUrl = user?.id
            ? `https://t.me/${botUsername}?start=${encodeURIComponent(String(user.id))}`
            : `https://t.me/${botUsername}`;

          return (
            <div className="max-w-3xl space-y-6">
              <div className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950">
                <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-sky-500/10 blur-3xl" />

                <div className="relative p-6 sm:p-8">
                  {/* Header */}
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-sky-400/20 bg-sky-500/10 text-sky-400">
                        <Send size={30} />
                      </div>

                      <div>
                        <h2 className="text-xl font-bold text-white">
                          Telegram Notifications
                        </h2>
                        <p className="mt-1 text-sm text-slate-400">
                          Receive matching job opportunities on Telegram.
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                        isTelegramConnected
                          ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                          : "border-amber-400/20 bg-amber-400/10 text-amber-300"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isTelegramConnected ? "bg-emerald-400" : "bg-amber-400"
                        }`}
                      />
                      {isTelegramConnected ? "Connected" : "Not connected"}
                    </span>
                  </div>

                  {/* Feature highlights */}
                  <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                      <Bell size={19} className="text-emerald-400" />
                      <p className="mt-3 text-sm font-semibold text-slate-200">
                        Job alerts
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Get notified about matching opportunities.
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                      <Target size={19} className="text-violet-400" />
                      <p className="mt-3 text-sm font-semibold text-slate-200">
                        Relevant jobs
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Focus on opportunities matching your interests.
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                      <Smartphone size={19} className="text-sky-400" />
                      <p className="mt-3 text-sm font-semibold text-slate-200">
                        Stay updated
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Access notifications from your phone or desktop.
                      </p>
                    </div>
                  </div>

                  {/* Connection status */}
                  <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Link2 size={17} className="text-sky-400" />
                      {isTelegramConnected
                        ? "Your Telegram account"
                        : "Connect your Telegram account"}
                    </h3>

                    {isTelegramConnected ? (
                      <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.06] p-4">
                        <CheckCircle2
                          size={20}
                          className="mt-0.5 shrink-0 text-emerald-400"
                        />
                        <div>
                          <p className="text-sm font-medium text-emerald-200">
                            Telegram connection detected
                          </p>
                          {user?.telegram_username && (
                            <p className="mt-1 text-sm text-slate-400">
                              @{String(user.telegram_username).replace(/^@/, "")}
                            </p>
                          )}
                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            Your profile contains Telegram connection information.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="mt-2 text-sm leading-6 text-slate-400">
                          Open the JobPulse bot and press Start to begin linking your
                          account. Follow the bot's instructions to finish setup.
                        </p>

                        <ol className="mt-4 space-y-3">
                          {[
                            "Open the JobPulse Telegram bot.",
                            "Press Start to initialize the conversation.",
                            "Follow the bot's instructions to link your account.",
                          ].map((step, index) => (
                            <li key={step} className="flex items-center gap-3">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-xs font-bold text-sky-300">
                                {index + 1}
                              </span>
                              <span className="text-sm text-slate-300">{step}</span>
                            </li>
                          ))}
                        </ol>
                      </>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <a
                      href={telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-950/20 transition hover:bg-sky-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50"
                    >
                      <Send size={17} />
                      {isTelegramConnected ? "Open Telegram Bot" : "Connect Telegram"}
                      <ArrowUpRight size={16} />
                    </a>

                    {isTelegramConnected && (
                      <div className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-5 py-3 text-sm font-semibold text-emerald-300">
                        <CheckCircle2 size={17} />
                        Account linked
                      </div>
                    )}
                  </div>

                  <p className="mt-4 text-center text-xs leading-5 text-slate-500">
                    Connection status is based on the Telegram fields returned by your
                    profile API.
                  </p>
                </div>
              </div>
            </div>
          );
        })()}


        {/* ===================== SECURITY TAB ===================== */}
        {activeTab === 'security' && (
          <div className="bg-slate-900/60 backdrop-blur-xl rounded-3xl p-8 shadow-2xl border border-slate-800/80 max-w-xl space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-950/80 border border-emerald-800/60 text-emerald-400 rounded-2xl">
                <ShieldCheck size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">Change Password</h3>
                <p className="text-slate-400 text-xs font-semibold mt-0.5">
                  Ensure your account is using a secure password.
                </p>
              </div>
            </div>

            {passMessage && (
              <div
                className={`p-4 rounded-2xl text-xs font-bold ${
                  passMessage.type === 'success'
                    ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/80'
                    : 'bg-rose-950/80 text-rose-300 border border-rose-800/80'
                }`}
              >
                {passMessage.text}
              </div>
            )}

            <form onSubmit={handleUpdatePassword} className="space-y-5">
              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                  Current Password
                </label>
                <input
                  type="password"
                  name="current_password"
                  required
                  value={passwords.current_password}
                  onChange={handlePasswordChange}
                  className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                  New Password
                </label>
                <input
                  type="password"
                  name="password"
                  required
                  value={passwords.password}
                  onChange={handlePasswordChange}
                  className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-2">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  name="password_confirmation"
                  required
                  value={passwords.password_confirmation}
                  onChange={handlePasswordChange}
                  className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-2xl text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                />
              </div>
              <button
                type="submit"
                disabled={passLoading}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-black transition-all disabled:opacity-50"
              >
                {passLoading ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}