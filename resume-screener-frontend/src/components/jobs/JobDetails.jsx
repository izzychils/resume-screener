import { motion } from 'framer-motion';
import { Calendar, CheckCircle, XCircle, MapPin, Briefcase, DollarSign, Award, Tag } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';
import { formatDate } from '../../utils/formatters';
import { parseRequirements } from '../../utils/helpers';

const JobDetails = ({ job, onApply, onEdit, onDelete, isRecruiter = false }) => {
    if (!job) return null;
    const requirements = parseRequirements(job.requirements);
    const keySkills = job.key_skills || [];

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
        >
            <Card className="p-8">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                            {job.title}
                        </h1>
                        <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400 flex-wrap">
                            <span className="flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                Posted on {formatDate(job.created_at)}
                            </span>
                            <Badge variant={job.is_active ? 'success' : 'danger'} dot>
                                {job.is_active ? 'Active' : 'Closed'}
                            </Badge>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        {isRecruiter ? (
                            <>
                                {onEdit && (
                                    <Button variant="outline" size="sm" onClick={onEdit}>
                                        Edit
                                    </Button>
                                )}
                                {onDelete && (
                                    <Button variant="danger" size="sm" onClick={onDelete}>
                                        Delete
                                    </Button>
                                )}
                            </>
                        ) : (
                            job.is_active && onApply && (
                                <Button variant="primary" onClick={onApply}>
                                    Apply Now
                                </Button>
                            )
                        )}
                    </div>
                </div>

                {/* Quick Info Grid */}
                {(job.location || job.job_type || job.experience_level || job.salary_range) && (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
                        {job.location && (
                            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50 dark:bg-dark-700/50">
                                <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                                    <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Location</p>
                                    <p className="text-sm font-medium text-gray-900 dark:text-white">{job.location}</p>
                                </div>
                            </div>
                        )}
                        {job.job_type && (
                            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50 dark:bg-dark-700/50">
                                <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                                    <Briefcase className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Job Type</p>
                                    <p className="text-sm font-medium text-gray-900 dark:text-white">{job.job_type}</p>
                                </div>
                            </div>
                        )}
                        {job.experience_level && (
                            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50 dark:bg-dark-700/50">
                                <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                                    <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Experience</p>
                                    <p className="text-sm font-medium text-gray-900 dark:text-white">{job.experience_level}</p>
                                </div>
                            </div>
                        )}
                        {job.salary_range && (
                            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50 dark:bg-dark-700/50">
                                <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                                    <DollarSign className="w-4 h-4 text-green-600 dark:text-green-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Salary</p>
                                    <p className="text-sm font-medium text-gray-900 dark:text-white">{job.salary_range}</p>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Description */}
                <div className="mb-6">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                        Description
                    </h2>
                    <p className="text-gray-600 dark:text-gray-400 leading-relaxed whitespace-pre-line">
                        {job.description}
                    </p>
                </div>

                {/* Required Skills */}
                <div className="mb-6">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                        Required Skills
                    </h2>
                    <div className="flex flex-wrap gap-2">
                        {requirements.map((req) => (
                            <Badge key={req} variant="primary">
                                {req}
                            </Badge>
                        ))}
                    </div>
                </div>

                {/* Key Skills Tags */}
                {keySkills.length > 0 && (
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                            <Tag className="w-4 h-4" />
                            Key Skills
                        </h2>
                        <div className="flex flex-wrap gap-2">
                            {keySkills.map((skill) => (
                                <span
                                    key={skill}
                                    className="inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium
                                        bg-gradient-to-r from-primary-50 to-primary-100 
                                        dark:from-primary-900/20 dark:to-primary-800/20
                                        text-primary-700 dark:text-primary-300
                                        border border-primary-200 dark:border-primary-800/40"
                                >
                                    {skill}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </Card>
        </motion.div>
    );
};

export default JobDetails;
