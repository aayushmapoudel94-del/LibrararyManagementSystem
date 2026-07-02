import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ToastContainer from "./components/Toast";
import { CartProvider } from "./context/CartContext";
import ProtectedRoute from "./components/ProtectedRoute";
import LandingPage from "./components/LandingPage";
import LoginPage from "./components/LoginPage";
import AdminLoginPage from "./components/AdminLoginPage";
import SignupPage from "./components/SignupPage";
import HomePage from "./pages/HomePage";
import BrowseBooksPage from "./pages/BrowseBooksPage";
import AuthorPage from "./pages/AuthorPage";
import AdminDashboard from "./pages/AdminDashboard";
import AddBookPage from "./pages/AddBookPage";
import BookDetailsPage from "./pages/BookDetailsPage";
import UserDashboard from "./pages/UserDashboard";
import UserProfilePage from "./pages/UserProfilePage";
import EbookReader from "./pages/EbookReader";
import EbooksPage from "./pages/EbooksPage";
import DonateBookPage from "./pages/DonateBookPage";
import ThriftBooksPage from "./pages/ThriftBooksPage";
import NotificationsPage from "./pages/NotificationsPage";
import BecomeAuthorPage from "./pages/BecomeAuthorPage";
import AboutUs from "./pages/AboutUsPage";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import AuthCallbackPage from './pages/AuthCallbackPage';
import CartPage from './pages/CartPage';
import ReturnReviewPage from './pages/ReturnReviewPage';
import CommunityPage from './pages/CommunityPage';
import AskQuestionPage from './pages/AskQuestionPage';
import QuestionDetailPage from './pages/QuestionDetailPage';
import ChatPage from './pages/ChatPage';
import AskAuthorPage from './pages/AskAuthorPage';
import AuthorQuestionsPage from './pages/AuthorQuestionsPage';
import ForumPage from './pages/ForumPage';
import ForgotPasswordPage from './components/ForgotPasswordPage';
import ResetPasswordPage from './components/ResetPasswordPage';
import CheckoutPage from './pages/CheckoutPage';
import BorrowCheckoutPage from './pages/BorrowCheckoutPage';

function App() {
  return (
    <>
    <ToastContainer />
    <CartProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/homepage" element={<HomePage/>}/>
        <Route path="/browse" element={<BrowseBooksPage/>}/>
        <Route path="/become-author" element={<BecomeAuthorPage/>}/>
        <Route path="/authorpage" element={<AuthorPage/>}/>
        <Route path="/author/dashboard" element={<AuthorPage/>}/>
        <Route path="/author/questions" element={<AuthorQuestionsPage/>}/>
        <Route path="/author/add-book" element={<AddBookPage/>}/>
        <Route path="/author/books/:id/edit" element={<AddBookPage/>}/>
        <Route path="/admin/dashboard" element={<AdminDashboard/>}/>
        <Route path="/admin/books/add" element={<AddBookPage/>}/>
        <Route path="/admin/books/:id/edit" element={<AddBookPage/>}/>
        <Route path="/admin/books/:id" element={<BookDetailsPage/>}/>
        <Route path="/books/:id" element={<BookDetailsPage/>}/>
        <Route path="/my-library" element={<ProtectedRoute><UserDashboard/></ProtectedRoute>}/>
        <Route path="/return-review/:bookId" element={<ProtectedRoute><ReturnReviewPage/></ProtectedRoute>}/>
        <Route path="/settings" element={<ProtectedRoute><UserProfilePage /></ProtectedRoute>} />
        <Route path="/profile" element={<Navigate to="/settings" replace />} />
        <Route path="/read/:id" element={<EbookReader/>}/>
        <Route path="/e-books" element={<EbooksPage/>}/>
        <Route path="/donate" element={<ProtectedRoute><DonateBookPage/></ProtectedRoute>}/>
        <Route path="/thrift-books" element={<ProtectedRoute><ThriftBooksPage/></ProtectedRoute>}/>
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage/></ProtectedRoute>}/>
        <Route path="/community" element={<CommunityPage/>}/>
        <Route path="/forum" element={<ProtectedRoute><ForumPage/></ProtectedRoute>}/>
        <Route path="/ask-question" element={<ProtectedRoute><AskQuestionPage/></ProtectedRoute>}/>
        <Route path="/ask-author" element={<ProtectedRoute><AskAuthorPage/></ProtectedRoute>}/>
        <Route path="/question/:questionId" element={<QuestionDetailPage/>}/>
        <Route path="/messages" element={<ProtectedRoute><ChatPage/></ProtectedRoute>}/>
        <Route path="/chat/:userId" element={<ProtectedRoute><ChatPage/></ProtectedRoute>}/>
        <Route path="/cart" element={<ProtectedRoute><CartPage/></ProtectedRoute>}/>
        <Route path="/checkout" element={<ProtectedRoute><CheckoutPage/></ProtectedRoute>}/>
        <Route path="/borrow-checkout" element={<ProtectedRoute><BorrowCheckoutPage/></ProtectedRoute>}/>
        <Route path="/about" element={<AboutUs/>}/>
        <Route path="/privacy" element={<PrivacyPolicy/>}/>
        <Route path="/verify-email" element={<Navigate to="/login" replace />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/*/auth/callback" element={<AuthCallbackPage />} />
      </Routes>
    </BrowserRouter>
    </CartProvider>
    </>
  );
}

export default App;