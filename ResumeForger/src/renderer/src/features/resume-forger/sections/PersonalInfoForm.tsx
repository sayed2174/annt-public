import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Phone, MapPin, Linkedin, Globe, FileText, Sparkles, Image as ImageIcon, X } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { SmartCard } from '../SmartCard';
import { cn } from '../cn';

const getInputClasses = (_isDark?: boolean) => 'rf-input';

export const PersonalInfoForm: React.FC = () => {
  const { resumeData, setPersonalInfo } = useResumeStore();
  const { isDark } = useSettingsStore();
  const { personal_info } = resumeData;
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  const handleGenerateSummary = async () => {
    setIsGeneratingSummary(true);
    setTimeout(() => {
      const generatedSummary = `Experienced professional with a strong background in ${resumeData.experience[0]?.title || 'the industry'}. Skilled in ${resumeData.skills[0]?.skills.slice(0, 3).join(', ') || 'various technologies'}. Proven track record of delivering results.`;
      setPersonalInfo({ summary: generatedSummary });
      setIsGeneratingSummary(false);
    }, 1500);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert("Image must be less than 2MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setPersonalInfo({ photo_base64: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className={cn("text-2xl font-bold mb-2", isDark ? "text-white" : "text-slate-900")}>Personal Information</h2>
        <p className={isDark ? "text-slate-400" : "text-slate-600"}>Let's start with your basic information</p>
      </motion.div>

      <SmartCard id="personal-basic" index={0}>
        <div className="space-y-6">
          {/* PHOTO UPLOAD */}
          <div className="flex items-center gap-6 pb-2">
            <div className="relative group">
              <div className={cn("w-24 h-24 rounded-full flex items-center justify-center overflow-hidden border-2 border-dashed transition-colors", 
                personal_info.photo_base64 ? "border-blue-500" : isDark ? "border-slate-700 hover:border-blue-500" : "border-slate-300 hover:border-blue-500",
                isDark ? "bg-slate-800" : "bg-slate-50"
              )}>
                {personal_info.photo_base64 ? (
                  <img src={personal_info.photo_base64} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className={cn("w-8 h-8", isDark ? "text-slate-600" : "text-slate-400")} />
                )}
              </div>
              
              <div 
                className="absolute inset-0 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="text-white text-xs font-semibold text-center leading-tight">
                  {personal_info.photo_base64 ? 'Change\nPhoto' : 'Upload\nPhoto'}
                </div>
              </div>
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handlePhotoUpload} />
              
              {personal_info.photo_base64 && (
                <button 
                  onClick={() => setPersonalInfo({ photo_base64: '' })}
                  className="absolute -top-1 -right-1 bg-red-500 text-white p-1 rounded-full hover:bg-red-600 transition-colors shadow-md"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <div>
              <h3 className={cn("text-sm font-semibold mb-1", isDark ? "text-slate-200" : "text-slate-800")}>Profile Picture</h3>
              <p className={cn("text-xs max-w-[250px]", isDark ? "text-slate-500" : "text-slate-500")}>We recommend a professional headshot. This will only render in "modern_photo" and "elegant_photo" PDF templates.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Full Name *</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input type="text" value={personal_info.full_name} onChange={(e) => setPersonalInfo({ full_name: e.target.value })} placeholder="John Doe" className={cn(getInputClasses(isDark), 'pl-12')} />
              </div>
            </div>
            <div>
              <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Email *</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input type="email" value={personal_info.email} onChange={(e) => setPersonalInfo({ email: e.target.value })} placeholder="john@example.com" className={cn(getInputClasses(isDark), 'pl-12')} />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input type="tel" value={personal_info.phone || ''} onChange={(e) => setPersonalInfo({ phone: e.target.value })} placeholder="+1 (555) 123-4567" className={cn(getInputClasses(isDark), 'pl-12')} />
              </div>
            </div>
            <div>
              <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Location</label>
              <div className="relative">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input type="text" value={personal_info.location || ''} onChange={(e) => setPersonalInfo({ location: e.target.value })} placeholder="San Francisco, CA" className={cn(getInputClasses(isDark), 'pl-12')} />
              </div>
            </div>
          </div>
        </div>
      </SmartCard>

      <SmartCard id="personal-links" index={1}>
        <div className="space-y-4">
          <h3 className={cn("text-sm font-medium mb-4", isDark ? "text-slate-300" : "text-slate-800")}>Online Presence</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>LinkedIn Profile</label>
              <div className="relative">
                <Linkedin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input type="url" value={personal_info.linkedin || ''} onChange={(e) => setPersonalInfo({ linkedin: e.target.value })} placeholder="https://linkedin.com/in/johndoe" className={cn(getInputClasses(isDark), 'pl-12')} />
              </div>
            </div>
            <div>
              <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Portfolio Website</label>
              <div className="relative">
                <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input type="url" value={personal_info.portfolio || ''} onChange={(e) => setPersonalInfo({ portfolio: e.target.value })} placeholder="https://johndoe.com" className={cn(getInputClasses(isDark), 'pl-12')} />
              </div>
            </div>
          </div>
        </div>
      </SmartCard>

      <SmartCard id="personal-summary" index={2}>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className={cn("text-sm font-medium", isDark ? "text-slate-300" : "text-slate-800")}>Professional Summary</h3>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleGenerateSummary}
              disabled={isGeneratingSummary}
              className="px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 bg-blue-500/20 text-blue-500 hover:bg-blue-500/30 transition-colors disabled:opacity-50 font-medium"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isGeneratingSummary ? 'Generating...' : 'AI Generate'}
            </motion.button>
          </div>
          <div className="relative">
            <FileText className="absolute left-4 top-4 w-5 h-5 text-slate-500" />
            <textarea
              value={personal_info.summary || ''}
              onChange={(e) => setPersonalInfo({ summary: e.target.value })}
              placeholder="Write a brief summary of your professional background and key strengths..."
              rows={5}
              className={cn(getInputClasses(isDark), 'pl-12 resize-none')}
            />
          </div>
          <p className={cn("text-xs", isDark ? "text-slate-500" : "text-slate-600")}>Tip: Keep your summary concise (2-4 sentences) and highlight your key achievements.</p>
        </div>
      </SmartCard>
    </div>
  );
};

export default PersonalInfoForm;
