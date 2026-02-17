import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Briefcase, Users, TrendingUp, FileText, Plus, Clock, Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getDashboardAnalytics } from '../../services/api';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatsCard from '../../components/analytics/StatsCard';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Loading from '../../components/common/Loading';
import { formatDate } from '../../utils/formatters';

const Dashboard = () => {
    const [analytics, setAnalytics] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        const fetch = async () => {
            try {
                const data = await getDashboardAnalytics();
                setAnalytics(data);
            } catch (err) {
                console.error('Failed to load analytics:', err);
            } finally {
                setIsLoading(false);
            }
        };
        fetch();
    }, []);

    if (isLoading) return <DashboardLayout><Loading text="Loading dashboard..." /></DashboardLayout>;

    const statusColors = {
        pending: 'info',
        processed: 'success',
        failed: 'danger',
        error: 'danger',
    };

    return (
        <DashboardLayout>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
                        <p className="text-gray-600 dark:text-gray-400 mt-1">Overview of your recruitment activity</p>
                    </div>
                    <Button icon={Plus} onClick={() => navigate('/recruiter/jobs/create')}>
                        Create Job
                    </Button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                    <StatsCard
                        label="Total Jobs"
                        value={analytics?.total_jobs ?? 0}
                        icon={Briefcase}
                        color="primary"
                    />
                    <StatsCard
                        label="Active Jobs"
                        value={analytics?.active_jobs ?? 0}
                        icon={TrendingUp}
                        color="green"
                    />
                    <StatsCard
                        label="Total Candidates"
                        value={analytics?.total_candidates ?? 0}
                        icon={Users}
                        color="blue"
                    />
                    <StatsCard
                        label="Applications"
                        value={analytics?.total_applications ?? 0}
                        icon={FileText}
                        color="purple"
                    />
                    <StatsCard
                        label="New (7 days)"
                        value={analytics?.new_applications_count ?? 0}
                        icon={Bell}
                        color="yellow"
                    />
                </div>

                {/* Application Status Breakdown */}
                {analytics?.status_breakdown && (
                    <div className="mb-8">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Application Status</h2>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {Object.entries(analytics.status_breakdown).map(([status, count]) => (
                                <Card key={status} className="p-4 text-center">
                                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{count}</p>
                                    <Badge variant={statusColors[status] || 'neutral'} dot className="mt-1">
                                        {status.charAt(0).toUpperCase() + status.slice(1)}
                                    </Badge>
                                </Card>
                            ))}
                        </div>
                    </div>
                )}

                <div className="grid lg:grid-cols-2 gap-8">
                    {/* Jobs with Candidate Counts */}
                    {analytics?.jobs_with_counts?.length > 0 && (
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Jobs Overview</h2>
                            <Card className="divide-y divide-gray-200 dark:divide-dark-700">
                                {analytics.jobs_with_counts.map((job) => (
                                    <div
                                        key={job.job_id}
                                        className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-dark-700 cursor-pointer transition-colors"
                                        onClick={() => navigate(`/recruiter/jobs/${job.job_id}/candidates`)}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <h3 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                                {job.title}
                                            </h3>
                                            <Badge variant={job.is_active ? 'success' : 'neutral'} size="sm" dot>
                                                {job.is_active ? 'Active' : 'Closed'}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 ml-4">
                                            <Users className="w-4 h-4" />
                                            <span className="font-semibold">{job.candidate_count}</span>
                                        </div>
                                    </div>
                                ))}
                            </Card>
                        </div>
                    )}

                    {/* Recent Applications */}
                    {analytics?.recent_applications?.length > 0 && (
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Applications</h2>
                            <Card className="divide-y divide-gray-200 dark:divide-dark-700">
                                {analytics.recent_applications.map((app) => (
                                    <div key={app.application_id} className="p-4">
                                        <div className="flex items-center justify-between">
                                            <div className="min-w-0">
                                                <h3 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                                    {app.candidate_name}
                                                </h3>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                    Applied for {app.job_title}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-3 ml-4">
                                                <span className="text-xs text-gray-400 flex items-center gap-1">
                                                    <Clock className="w-3 h-3" />
                                                    {formatDate(app.created_at)}
                                                </span>
                                                <Badge variant={statusColors[app.status] || 'neutral'} size="sm">
                                                    {app.status}
                                                </Badge>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </Card>
                        </div>
                    )}
                </div>
            </motion.div>
        </DashboardLayout>
    );
};

export default Dashboard;
