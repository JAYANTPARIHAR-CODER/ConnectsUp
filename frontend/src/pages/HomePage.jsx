import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import StoriesTray from "../components/Feed/StoriesTray";
import PostCard from "../components/Feed/PostCard";
import FollowingSidebar from "../components/Feed/FollowingSidebar";
import Loader from "../components/Common/Loader";
import EmptyState from "../components/Common/EmptyState";
import { Sparkles, Compass } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function HomePage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchFeed = async () => {
    try {
      const res = await api.getFeed();
      if (res.success) {
        console.log("API FEED RESPONSE:", res.posts);

        console.log(
          "POST CAPTIONS:",
          res.posts.map((post) => post.caption),
        );

        setPosts(res.posts || []);
      }
    } catch (err) {
      console.error("Failed to load feed:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeed();
  }, []);

  const handleDeletePost = (id) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        gap: "40px",
        width: "100%",
        maxWidth: "980px",
        padding: "24px 16px",
        margin: "0 auto",
      }}
    >
      {/* Main Feed Column */}
      <div
        style={{
          width: "100%",
          maxWidth: "630px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {/* Stories Tray */}
        <StoriesTray />

        {/* Posts Stream */}
        {loading ? (
          <Loader text="Loading your feed..." />
        ) : posts.length === 0 ? (
          <EmptyState
            icon={<Compass size={32} />}
            title="Welcome to ConnectUp!"
            message="Your feed is currently quiet. Follow accounts or explore popular posts to see what friends are sharing."
            actionText="Discover People & Posts"
            onAction={() => navigate("/explore")}
          />
        ) : (
          posts.map((post) => (
            <PostCard key={post.id} post={post} onDelete={handleDeletePost} />
          ))
        )}
      </div>

      {/* Following Sidebar (Desktop) */}
      <FollowingSidebar />
    </div>
  );
}
