import axios from "axios";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import "./SignUp.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SignUp = () => {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const navigate = useNavigate();

  // Handle sign up and redirect to login page
  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error("Full name must be at least 2 characters long!");
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      toast.error("Please enter a valid email address!");
      return;
    }
    if (userName.length < 3) {
      toast.error("Username must be at least 3 characters long!");
      return;
    }
    if (userName.includes(" ")) {
      toast.error("Username cannot contain spaces!");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters long!");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match!");
      return;
    }

    const response = await axios
      .post("/api/auth/signup", {
        fullName: fullName.trim(),
        email: email.trim(),
        userName,
        password,
      })
      .catch((error) => {
        toast.error(error.response?.data?.message || "Sign up failed");
      });

    if (response && response.data) {
      toast.success("Account created successfully!");
      setFullName("");
      setEmail("");
      setUserName("");
      setPassword("");
      setConfirmPassword("");
      navigate("/login");
    }
  };

  return (
    <div className="sign-up-page">
      <form onSubmit={(e) => handleSignUp(e)} className="sign-up-form">
        <h1>Sign Up</h1>
        <div>
          <label htmlFor="fullName">Full Name:</label>
          <input
            type="text"
            value={fullName}
            required
            id="fullName"
            name="fullName"
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="email">Email:</label>
          <input
            type="email"
            value={email}
            required
            id="email"
            name="email"
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="username">Username:</label>
          <input
            type="text"
            value={userName}
            required
            id="username"
            name="username"
            onChange={(e) => setUserName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="password">Password:</label>
          <input
            type="password"
            required
            id="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="confirmPassword">Confirm Password:</label>
          <input
            type="password"
            required
            id="confirmPassword"
            name="confirmPassword"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        <button type="submit">Sign Up</button>
        <p>
          Already have an account? <Link to="/login">Log In</Link>
        </p>
      </form>
    </div>
  );
};

export default SignUp;
