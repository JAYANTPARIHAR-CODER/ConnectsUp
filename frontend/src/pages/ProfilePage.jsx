import React, { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import ProfileHeader from "../components/Profile/ProfileHeader";
import PostGrid from "../components/Profile/PostGrid";
import Loader from "../components/Common/Loader";
import EmptyState from "../components/Common/EmptyState";

export default function ProfilePage() {
  const { username } = useParams();
  const { user: currentUser } = useAuth();

  const [profileUser, setProfileUser] = useState(null);
  const [isSelf, setIsSelf] = useState(false);
  const [posts, setPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [savedPostsError, setSavedPostsError] = useState(null);
  const [isRestricted, setIsRestricted] = useState(false);
  const [activeTab, setActiveTab] = useState("posts"); // 'posts' | 'saved'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // 1. Fetch profile user
      const userRes = await api.getUser(username);

      if (!userRes.success || !userRes.user) {
        setError("User not found");
        return;
      }

      const profileIsSelf =
        Boolean(currentUser?.id) &&
        currentUser.id === userRes.user.id;

      setProfileUser(userRes.user);
      setIsSelf(profileIsSelf);
      setSavedPostsError(null);

      // 2. Fetch profile posts separately
      try {
        const postsRes = await api.getUserPosts(username);

        if (postsRes.success) {
          setIsRestricted(postsRes.isRestricted || false);
          setPosts(postsRes.posts || []);
        }
      } catch (postsError) {
        console.error("Profile posts error:", postsError);
        setPosts([]);
      }

      // 3. Fetch saved posts for own profile
      if (profileIsSelf) {
        try {
          const savedRes = await api.getMySavedPosts();

          if (!savedRes.success) {
            throw new Error(savedRes.error || "Failed to load saved posts");
          }
          setSavedPosts(savedRes.posts || []);
        } catch (savedError) {
          console.error("Saved posts error:", savedError);
          setSavedPostsError(
            savedError.message || "Failed to load saved posts",
          );
        }
      } else {
        setSavedPosts([]);
      }
    } catch (err) {
      console.error("Profile loading error:", err);
      setError(err.message || "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, [username, currentUser]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  if (loading) {
    return <Loader text="Loading profile..." />;
  }

  if (error || !profileUser) {
    return (
      <EmptyState
        title="Account Not Found"
        message="The link you followed may be broken, or the user account may have been removed."
      />
    );
  }

  return (
    <div style={{ width: "100%", padding: "20px 16px", margin: "0 auto" }}>
      <ProfileHeader
        profileUser={
          isSelf && currentUser
            ? { ...profileUser, ...currentUser }
            : profileUser
        }
        isSelf={isSelf}
        onProfileUpdated={fetchProfile}
      />

      <div style={{ marginTop: "24px" }}>
        <PostGrid
          posts={activeTab === "saved" ? savedPosts : posts}
          isRestricted={isRestricted}
          activeTab={activeTab}
          savedPostsError={savedPostsError}
          onTabChange={setActiveTab}
          showSavedTab={isSelf}
          onPostDeleted={fetchProfile}
          onPostUpdated={fetchProfile}
        />
      </div>
    </div>
  );
}
