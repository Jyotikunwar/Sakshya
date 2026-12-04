
"use client";

import { useMemo, useState } from "react";
import {
  Star,
  MessageSquare,
  CalendarDays,
  MapPin,
  Users,
  Image as ImageIcon,
  Send,
  CheckCircle2,
  Clock,
  Eye,
  X,
  MessageCircle,
} from "lucide-react";
import { getDonorProjects, fmtDate } from "@/lib/donor-sample";

type Activity = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  date: string;
  location: string;
  participants: number;
  status: "Verified" | "Pending";
  evidence: string[];
};

type ActivityReview = {
  activityId: string;
  rating: number;
  comment: string;
  date: string;
};

const sampleActivities: Activity[] = [
  {
    id: "ACT-001",
    projectId: "p1",
    title: "Basic Computer Training",
    description:
      "Students participated in basic computer training covering computer fundamentals, typing and essential digital skills.",
    date: "2026-11-20",
    location: "Bidur, Nuwakot",
    participants: 45,
    status: "Verified",
    evidence: [
      "https://images.unsplash.com/photo-1509062522246-3755977927d7",
      "https://images.unsplash.com/photo-1516321318423-f06f85e504b3",
    ],
  },
  {
    id: "ACT-002",
    projectId: "p1",
    title: "Digital Literacy Workshop",
    description:
      "A practical workshop was conducted to help students use computers and online learning resources.",
    date: "2026-11-25",
    location: "Bidur, Nuwakot",
    participants: 38,
    status: "Verified",
    evidence: [
      "https://images.unsplash.com/photo-1522202176988-66273c2fd55f",
    ],
  },
  {
    id: "ACT-003",
    projectId: "p2",
    title: "Community Health Awareness",
    description:
      "Community members participated in a health awareness session covering hygiene and preventive healthcare.",
    date: "2026-11-18",
    location: "Pokhara, Kaski",
    participants: 60,
    status: "Verified",
    evidence: [
      "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d",
    ],
  },
  {
    id: "ACT-004",
    projectId: "p4",
    title: "Community Water Awareness",
    description:
      "A community awareness activity was conducted on safe drinking water and proper water handling.",
    date: "2026-11-15",
    location: "Chandannath, Jumla",
    participants: 52,
    status: "Verified",
    evidence: [
      "https://images.unsplash.com/photo-1541544741938-0af808871cc0",
    ],
  },
];

const initialReviews: ActivityReview[] = [
  {
    activityId: "ACT-001",
    rating: 5,
    comment:
      "Great work. It is encouraging to see students gaining practical digital skills.",
    date: "2026-11-22",
  },
];

export default function DonorActivityReviewsPage() {
  const projects = getDonorProjects();

  const [reviews, setReviews] = useState<ActivityReview[]>(initialReviews);
  const [selectedProject, setSelectedProject] = useState("all");
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(
    null
  );
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showEvidence, setShowEvidence] = useState<Activity | null>(null);
  const [activeTab, setActiveTab] = useState<"activities" | "my-reviews">(
    "activities"
  );

  const supportedProjectIds = useMemo(
    () => new Set(projects.map((project) => project.id)),
    [projects]
  );

  const activities = sampleActivities.filter(
    (activity) =>
      supportedProjectIds.has(activity.projectId) &&
      activity.status === "Verified"
  );

  const filteredActivities = activities.filter(
    (activity) =>
      selectedProject === "all" ||
      activity.projectId === selectedProject
  );

  const getProjectName = (projectId: string) => {
    const project = projects.find((item) => item.id === projectId);
    return project?.name ?? "Supported Project";
  };

  const getReview = (activityId: string) =>
    reviews.find((review) => review.activityId === activityId);

  const openReviewModal = (activity: Activity) => {
    const existingReview = getReview(activity.id);

    setSelectedActivity(activity);
    setRating(existingReview?.rating ?? 5);
    setComment(existingReview?.comment ?? "");
    setShowReviewModal(true);
  };

  const submitReview = () => {
    if (!selectedActivity || !comment.trim()) return;

    const newReview: ActivityReview = {
      activityId: selectedActivity.id,
      rating,
      comment: comment.trim(),
      date: new Date().toISOString().slice(0, 10),
    };

    setReviews((previous) => {
      const existing = previous.some(
        (review) => review.activityId === selectedActivity.id
      );

      if (existing) {
        return previous.map((review) =>
          review.activityId === selectedActivity.id
            ? newReview
            : review
        );
      }

      return [...previous, newReview];
    });

    setShowReviewModal(false);
    setSelectedActivity(null);
    setComment("");
  };

  const reviewedCount = activities.filter((activity) =>
    reviews.some((review) => review.activityId === activity.id)
  ).length;

  const averageRating =
    reviews.length > 0
      ? (
          reviews.reduce((total, review) => total + review.rating, 0) /
          reviews.length
        ).toFixed(1)
      : "0.0";

  const StarRating = ({
    value,
    size = 18,
  }: {
    value: number;
    size?: number;
  }) => (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          className={
            star <= value
              ? "fill-amber-400 text-amber-400"
              : "text-gray-300"
          }
        />
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Activity Reviews
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Review verified project activities and share your feedback.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-4 py-2.5 text-sm text-blue-700">
            <Eye size={17} />
            Verified activities only
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">Verified Activities</p>
              <CheckCircle2 className="text-green-600" size={21} />
            </div>
            <p className="mt-3 text-2xl font-bold text-gray-900">
              {activities.length}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              From your supported projects
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">Reviewed Activities</p>
              <MessageSquare className="text-blue-600" size={21} />
            </div>
            <p className="mt-3 text-2xl font-bold text-gray-900">
              {reviewedCount}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Activities with your feedback
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">Pending Reviews</p>
              <Clock className="text-amber-600" size={21} />
            </div>
            <p className="mt-3 text-2xl font-bold text-gray-900">
              {activities.length - reviewedCount}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Verified activities not yet reviewed
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">Your Average Rating</p>
              <Star className="fill-amber-400 text-amber-400" size={21} />
            </div>
            <p className="mt-3 text-2xl font-bold text-gray-900">
              {averageRating}
              <span className="ml-1 text-sm font-normal text-gray-400">
                / 5
              </span>
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Based on your submitted reviews
            </p>
          </div>
        </div>

        {/* Tabs and filter */}
        <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab("activities")}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                activeTab === "activities"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Verified Activities
            </button>

            <button
              onClick={() => setActiveTab("my-reviews")}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                activeTab === "my-reviews"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              My Reviews ({reviews.length})
            </button>
          </div>

          {activeTab === "activities" && (
            <select
              value={selectedProject}
              onChange={(event) => setSelectedProject(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-blue-500 sm:w-64"
            >
              <option value="all">All Supported Projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Activities */}
        {activeTab === "activities" && (
          <div className="space-y-4">
            {filteredActivities.length === 0 ? (
              <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
                <ImageIcon className="mx-auto text-gray-400" size={36} />
                <h3 className="mt-3 font-semibold text-gray-800">
                  No verified activities found
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  Verified activities from your supported projects will appear
                  here.
                </p>
              </div>
            ) : (
              filteredActivities.map((activity) => {
                const review = getReview(activity.id);

                return (
                  <div
                    key={activity.id}
                    className="overflow-hidden rounded-xl border border-gray-200 bg-white"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px]">
                      <div className="p-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                            {activity.id}
                          </span>
                          <span className="flex items-center gap-1 rounded-md bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                            <CheckCircle2 size={13} />
                            Verified by PM
                          </span>
                        </div>

                        <h3 className="mt-3 text-lg font-semibold text-gray-900">
                          {activity.title}
                        </h3>

                        <p className="mt-1 text-sm text-blue-700">
                          {getProjectName(activity.projectId)}
                        </p>

                        <p className="mt-3 text-sm leading-6 text-gray-600">
                          {activity.description}
                        </p>

                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500">
                          <span className="flex items-center gap-1.5">
                            <CalendarDays size={15} />
                            {fmtDate(activity.date)}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <MapPin size={15} />
                            {activity.location}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Users size={15} />
                            {activity.participants} participants
                          </span>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center gap-3">
                          <button
                            onClick={() => setShowEvidence(activity)}
                            className="flex items-center gap-2 rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                          >
                            <ImageIcon size={16} />
                            View Evidence ({activity.evidence.length})
                          </button>

                          <button
                            onClick={() => openReviewModal(activity)}
                            className="flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
                          >
                            <MessageSquare size={16} />
                            {review ? "Edit Review" : "Write a Review"}
                          </button>
                        </div>
                      </div>

                      <div className="border-t border-gray-100 bg-gray-50 p-5 lg:border-l lg:border-t-0">
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                          Your Review
                        </p>

                        {review ? (
                          <div className="mt-3">
                            <StarRating value={review.rating} />
                            <p className="mt-3 text-sm leading-6 text-gray-700">
                              {review.comment}
                            </p>
                            <p className="mt-3 text-xs text-gray-400">
                              Submitted: {fmtDate(review.date)}
                            </p>
                          </div>
                        ) : (
                          <div className="mt-4">
                            <p className="text-sm text-gray-500">
                              You have not reviewed this activity yet.
                            </p>
                            <p className="mt-2 text-xs text-gray-400">
                              Share your feedback about this activity.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* My Reviews */}
        {activeTab === "my-reviews" && (
          <div className="space-y-4">
            {reviews.length === 0 ? (
              <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
                <MessageCircle
                  className="mx-auto text-gray-400"
                  size={36}
                />
                <h3 className="mt-3 font-semibold text-gray-800">
                  No reviews yet
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  Your submitted activity reviews will appear here.
                </p>
              </div>
            ) : (
              reviews.map((review) => {
                const activity = activities.find(
                  (item) => item.id === review.activityId
                );

                if (!activity) return null;

                return (
                  <div
                    key={review.activityId}
                    className="rounded-xl border border-gray-200 bg-white p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-xs text-gray-400">
                          {activity.id}
                        </p>
                        <h3 className="mt-1 font-semibold text-gray-900">
                          {activity.title}
                        </h3>
                        <p className="mt-1 text-sm text-blue-700">
                          {getProjectName(activity.projectId)}
                        </p>
                      </div>

                      <button
                        onClick={() => openReviewModal(activity)}
                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Edit Review
                      </button>
                    </div>

                    <div className="mt-4">
                      <StarRating value={review.rating} />
                      <p className="mt-3 text-sm leading-6 text-gray-600">
                        {review.comment}
                      </p>
                      <p className="mt-3 text-xs text-gray-400">
                        Submitted: {fmtDate(review.date)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
          <div className="flex gap-3">
            <Eye className="mt-0.5 shrink-0 text-blue-600" size={19} />
            <div>
              <p className="text-sm font-semibold text-blue-900">
                Transparency and verification
              </p>
              <p className="mt-1 text-sm leading-6 text-blue-800">
                Only activities and evidence verified by the Project Manager
                are displayed here. Your reviews are feedback for the
                organization and do not change activity verification status.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Review Modal */}
      {showReviewModal && selectedActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 p-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {getReview(selectedActivity.id)
                    ? "Edit Your Review"
                    : "Write a Review"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {selectedActivity.title}
                </p>
              </div>

              <button
                onClick={() => setShowReviewModal(false)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                aria-label="Close review modal"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div>
                <label className="text-sm font-medium text-gray-700">
                  Your Rating
                </label>
                <div className="mt-3 flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} out of 5`}
                    >
                      <Star
                        size={32}
                        className={
                          star <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-gray-300 hover:text-amber-300"
                        }
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-sm font-medium text-gray-600">
                    {rating}/5
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="review-comment"
                  className="text-sm font-medium text-gray-700"
                >
                  Your Feedback
                </label>
                <textarea
                  id="review-comment"
                  rows={5}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Share your thoughts about this activity..."
                  className="mt-2 w-full resize-none rounded-lg border border-gray-300 px-3 py-3 text-sm text-gray-700 outline-none placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <p className="mt-1 text-xs text-gray-400">
                  Please write your feedback before submitting.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 p-5">
              <button
                onClick={() => setShowReviewModal(false)}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                onClick={submitReview}
                disabled={!comment.trim()}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={15} />
                Submit Review
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evidence Modal */}
      {showEvidence && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white">
            <div className="flex items-center justify-between border-b border-gray-200 p-5">
              <div>
                <h2 className="font-bold text-gray-900">
                  Activity Evidence
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {showEvidence.title}
                </p>
              </div>

              <button
                onClick={() => setShowEvidence(null)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
                aria-label="Close evidence modal"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              {showEvidence.evidence.map((image, index) => (
                <div
                  key={`${showEvidence.id}-${index}`}
                  className="overflow-hidden rounded-xl border border-gray-200"
                >
                  <img
                    src={image}
                    alt={`${showEvidence.title} evidence ${index + 1}`}
                    className="h-56 w-full object-cover"
                  />
                  <p className="p-3 text-xs text-gray-500">
                    Verified evidence {index + 1}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-gray-200 p-5 text-right">
              <button
                onClick={() => setShowEvidence(null)}
                className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
