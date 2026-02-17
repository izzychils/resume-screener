import { useState } from 'react';
import { motion } from 'framer-motion';
import Input from '../common/Input';
import Button from '../common/Button';
import Card from '../common/Card';
import { validateJobForm } from '../../utils/validators';
import { Briefcase, FileText, List, Save, MapPin, DollarSign, Tag, X } from 'lucide-react';
import { showToast } from '../../components/common/Toast';

const EXPERIENCE_LEVELS = ['Entry', 'Mid', 'Senior', 'Lead', 'Principal'];
const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];

const JobForm = ({ initialData = {}, onSubmit, isLoading = false, submitLabel = 'Create Job' }) => {
    const [formData, setFormData] = useState({
        title: initialData.title || '',
        description: initialData.description || '',
        requirements: initialData.requirements || '',
        is_active: initialData.is_active !== undefined ? initialData.is_active : true,
        experience_level: initialData.experience_level || '',
        job_type: initialData.job_type || '',
        location: initialData.location || '',
        salary_range: initialData.salary_range || '',
        key_skills: initialData.key_skills || [],
    });
    const [errors, setErrors] = useState({});
    const [skillInput, setSkillInput] = useState('');

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));
        if (errors[name]) {
            setErrors((prev) => ({ ...prev, [name]: null }));
        }
    };

    const addSkill = () => {
        const skill = skillInput.trim();
        if (skill && !formData.key_skills.includes(skill)) {
            setFormData((prev) => ({
                ...prev,
                key_skills: [...prev.key_skills, skill],
            }));
        }
        setSkillInput('');
    };

    const removeSkill = (skillToRemove) => {
        setFormData((prev) => ({
            ...prev,
            key_skills: prev.key_skills.filter((s) => s !== skillToRemove),
        }));
    };

    const handleSkillKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addSkill();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validation = validateJobForm(formData);
        if (!validation.valid) {
            setErrors(validation.errors);
            return;
        }
        try {
            await onSubmit(formData);
        } catch (err) {
            showToast.error(err.message || 'Failed to save job');
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
        >
            <Card className="p-8">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <Input
                        label="Job Title"
                        name="title"
                        icon={Briefcase}
                        placeholder="e.g. Python Engineer"
                        value={formData.title}
                        onChange={handleChange}
                        error={errors.title}
                    />

                    <div className="space-y-1">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            Description
                        </label>
                        <textarea
                            name="description"
                            rows={5}
                            placeholder="Include responsibilities, team info, culture, and what makes this role unique..."
                            value={formData.description}
                            onChange={handleChange}
                            className="block w-full rounded-lg border border-gray-300 dark:border-dark-600
                bg-white dark:bg-dark-800 text-gray-900 dark:text-white
                placeholder:text-gray-400 dark:placeholder:text-gray-500
                px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-500
                focus:border-transparent transition-all duration-200 resize-none"
                        />
                        {errors.description && (
                            <p className="text-sm text-red-500">{errors.description}</p>
                        )}
                    </div>

                    <Input
                        label="Requirements (comma-separated)"
                        name="requirements"
                        icon={List}
                        placeholder="e.g. python, sql, fastapi, django"
                        value={formData.requirements}
                        onChange={handleChange}
                        error={errors.requirements}
                    />

                    {/* Enriched fields */}
                    <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                Experience Level
                            </label>
                            <select
                                name="experience_level"
                                value={formData.experience_level}
                                onChange={handleChange}
                                className="block w-full rounded-lg border border-gray-300 dark:border-dark-600
                    bg-white dark:bg-dark-800 text-gray-900 dark:text-white
                    px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-500
                    focus:border-transparent transition-all duration-200"
                            >
                                <option value="">Select level...</option>
                                {EXPERIENCE_LEVELS.map((level) => (
                                    <option key={level} value={level}>{level}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                Job Type
                            </label>
                            <select
                                name="job_type"
                                value={formData.job_type}
                                onChange={handleChange}
                                className="block w-full rounded-lg border border-gray-300 dark:border-dark-600
                    bg-white dark:bg-dark-800 text-gray-900 dark:text-white
                    px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-500
                    focus:border-transparent transition-all duration-200"
                            >
                                <option value="">Select type...</option>
                                {JOB_TYPES.map((type) => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                        <Input
                            label="Location"
                            name="location"
                            icon={MapPin}
                            placeholder="e.g. Remote, New York, London"
                            value={formData.location}
                            onChange={handleChange}
                        />
                        <Input
                            label="Salary Range"
                            name="salary_range"
                            icon={DollarSign}
                            placeholder="e.g. $80k - $120k"
                            value={formData.salary_range}
                            onChange={handleChange}
                        />
                    </div>

                    {/* Key Skills Tag Input */}
                    <div className="space-y-1">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            Key Skills (tags)
                        </label>
                        <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                                <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                <input
                                    type="text"
                                    value={skillInput}
                                    onChange={(e) => setSkillInput(e.target.value)}
                                    onKeyDown={handleSkillKeyDown}
                                    placeholder="Type a skill and press Enter..."
                                    className="block w-full rounded-lg border border-gray-300 dark:border-dark-600
                        bg-white dark:bg-dark-800 text-gray-900 dark:text-white
                        placeholder:text-gray-400 dark:placeholder:text-gray-500
                        pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-500
                        focus:border-transparent transition-all duration-200"
                                />
                            </div>
                            <Button type="button" variant="secondary" size="md" onClick={addSkill} disabled={!skillInput.trim()}>
                                Add
                            </Button>
                        </div>
                        {formData.key_skills.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-2">
                                {formData.key_skills.map((skill) => (
                                    <span
                                        key={skill}
                                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium
                            bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300"
                                    >
                                        {skill}
                                        <button
                                            type="button"
                                            onClick={() => removeSkill(skill)}
                                            className="ml-0.5 hover:text-red-500 transition-colors"
                                        >
                                            <X className="w-3 h-3" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-3">
                        <input
                            type="checkbox"
                            id="is_active"
                            name="is_active"
                            checked={formData.is_active}
                            onChange={handleChange}
                            className="w-4 h-4 rounded border-gray-300 text-primary-600 
                focus:ring-primary-500 dark:border-dark-600 dark:bg-dark-800"
                        />
                        <label htmlFor="is_active" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            Active (accepting applications)
                        </label>
                    </div>

                    <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        fullWidth
                        icon={Save}
                        isLoading={isLoading}
                    >
                        {submitLabel}
                    </Button>
                </form>
            </Card>
        </motion.div>
    );
};

export default JobForm;
