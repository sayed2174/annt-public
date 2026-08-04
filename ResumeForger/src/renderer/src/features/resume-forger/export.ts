/**
 * ResumeForge Export Utilities
 */
import { toast } from 'sonner';

export const exportAsJSON = (data: any, filename?: string): void => {
  try {
    const dataStr = JSON.stringify(data, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `resumeforge-export-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Exported as JSON');
  } catch (error) {
    toast.error('Export failed');
  }
};

export const exportAsMarkdown = (data: any): string => {
  const { personal_info, experience, education, projects, skills } = data;
  let md = `# ${personal_info?.full_name || 'Resume'}\n\n`;
  if (personal_info?.summary) md += `> ${personal_info.summary}\n\n`;
  const contacts = [];
  if (personal_info?.email) contacts.push(`📧 ${personal_info.email}`);
  if (personal_info?.phone) contacts.push(`📱 ${personal_info.phone}`);
  if (personal_info?.location) contacts.push(`📍 ${personal_info.location}`);
  if (personal_info?.linkedin) contacts.push(`💼 [LinkedIn](${personal_info.linkedin})`);
  if (personal_info?.portfolio) contacts.push(`🌐 [Portfolio](${personal_info.portfolio})`);
  if (contacts.length > 0) md += contacts.join(' | ') + '\n\n';
  md += `---\n\n`;
  if (experience?.length > 0) {
    md += `## Experience\n\n`;
    experience.forEach((exp: any) => {
      md += `### ${exp.title} at ${exp.company}\n`;
      md += `*${exp.start_date} – ${exp.end_date || 'Present'}*\n\n`;
      if (exp.description) md += `${exp.description}\n\n`;
      if (exp.technologies?.length > 0) md += `**Technologies:** ${exp.technologies.join(', ')}\n\n`;
    });
  }
  if (education?.length > 0) {
    md += `## Education\n\n`;
    education.forEach((edu: any) => {
      md += `### ${edu.institution}\n`;
      md += `**${edu.degree}**${edu.field ? ` in ${edu.field}` : ''}\n`;
      if (edu.graduation_date) md += `*Graduated: ${edu.graduation_date}*\n`;
      if (edu.gpa) md += `*GPA: ${edu.gpa}*\n`;
      md += `\n`;
    });
  }
  if (projects?.length > 0) {
    md += `## Projects\n\n`;
    projects.forEach((proj: any) => {
      md += `### ${proj.name}\n`;
      if (proj.link) md += `[${proj.link}](${proj.link})\n\n`;
      if (proj.description) md += `${proj.description}\n\n`;
      if (proj.technologies?.length > 0) md += `**Technologies:** ${proj.technologies.join(', ')}\n\n`;
    });
  }
  if (skills?.length > 0) {
    md += `## Skills\n\n`;
    skills.forEach((category: any) => {
      md += `**${category.category}:** ${category.skills.join(', ')}\n\n`;
    });
  }
  return md;
};

export const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
    return true;
  } catch {
    toast.error('Failed to copy');
    return false;
  }
};

export const downloadFile = (url: string, filename: string): void => {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

export const validateResumeData = (data: any): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];
  if (!data?.personal_info?.full_name?.trim()) errors.push('Full name is required');
  if (!data?.personal_info?.email?.trim()) errors.push('Email is required');
  return { valid: errors.length === 0, errors };
};

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export const sanitizeFilename = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
