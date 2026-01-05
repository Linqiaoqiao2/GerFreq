import { useNavigate } from 'react-router-dom';
import { IoPerson, IoMail, IoLockClosed, IoNotifications, IoDownload, IoTrash, IoHelpCircle, IoStar, IoChevronForward, IoChevronDown } from 'react-icons/io5';
import { useState } from 'react';
import { GlobalColors } from '../styles/GlobalColors';
import './ProfilePage.css';

const ProfilePage = () => {
  const navigate = useNavigate();
  const [isPasswordExpanded, setIsPasswordExpanded] = useState(false);
  const [receiveDiscounts, setReceiveDiscounts] = useState(false);

  return (
    <div className="profile-screen">
      <div className="profile-content">
        <div className="profile-layout">
          {/* Left Panel: My Account */}
          <div className="account-panel">
            <h1 className="panel-title">My Account</h1>

            {/* Account Name */}
            <div className="account-field">
              <div className="field-header">
                <div className="field-icon-wrapper">
                  <IoPerson size={20} />
                </div>
                <div className="field-content">
                  <div className="field-label">Account name</div>
                  <div className="field-value">Alina Yu</div>
                </div>
              </div>
              <button className="edit-button" aria-label="Edit account name">
                <IoChevronForward size={20} />
              </button>
            </div>

            {/* Email */}
            <div className="account-field">
              <div className="field-header">
                <div className="field-icon-wrapper">
                  <IoMail size={20} />
                </div>
                <div className="field-content">
                  <div className="field-label">Email</div>
                  <div className="field-value">yumengmeng111@gmail.com</div>
                </div>
              </div>
              <button className="edit-button" aria-label="Edit email">
                <IoChevronForward size={20} />
              </button>
            </div>

            {/* Create a password */}
            <div className="account-field expandable">
              <div className="field-header" onClick={() => setIsPasswordExpanded(!isPasswordExpanded)}>
                <div className="field-icon-wrapper">
                  <IoLockClosed size={20} />
                </div>
                <div className="field-content">
                  <div className="field-label">Create a password</div>
                  <div className="field-description">To be used when logging into your account.</div>
                </div>
              </div>
              <button 
                className="expand-button"
                onClick={() => setIsPasswordExpanded(!isPasswordExpanded)}
                aria-label="Expand password section"
              >
                {isPasswordExpanded ? (
                  <IoChevronDown size={20} />
                ) : (
                  <IoChevronForward size={20} />
                )}
              </button>
              {isPasswordExpanded && (
                <div className="expanded-content">
                  <div className="password-form">
                    <input type="password" placeholder="Enter new password" className="password-input" />
                    <input type="password" placeholder="Confirm password" className="password-input" />
                    <button className="save-password-button">Save Password</button>
                  </div>
                </div>
              )}
            </div>

            {/* Receive discounts and tips */}
            <div className="account-field">
              <div className="field-header">
                <div className="field-icon-wrapper">
                  <IoNotifications size={20} />
                </div>
                <div className="field-content">
                  <div className="field-label">Receive discounts and tips</div>
                  <div className="field-description">Get information about DArticle news, promotions, and marketing events.</div>
                </div>
              </div>
              <div 
                className={`toggle-switch ${receiveDiscounts ? 'active' : ''}`}
                onClick={() => setReceiveDiscounts(!receiveDiscounts)}
              >
                <div className="toggle-slider"></div>
              </div>
            </div>

            {/* Download your data */}
            <div className="account-field clickable">
              <div className="field-header">
                <div className="field-icon-wrapper">
                  <IoDownload size={20} />
                </div>
                <div className="field-content">
                  <div className="field-label">Download your data</div>
                  <div className="field-description">Receive all personal information DArticle has accumulated in a machine-readable format via email.</div>
                </div>
              </div>
              <IoChevronForward size={20} className="arrow-icon" />
            </div>

            {/* Delete your account */}
            <div className="account-field clickable">
              <div className="field-header">
                <div className="field-icon-wrapper">
                  <IoTrash size={20} />
                </div>
                <div className="field-content">
                  <div className="field-label">Delete your account</div>
                  <div className="field-description">Start the process to delete your account.</div>
                </div>
              </div>
              <IoChevronForward size={20} className="arrow-icon" />
            </div>

            {/* Contact Support */}
            <div className="account-field clickable">
              <div className="field-header">
                <div className="field-icon-wrapper">
                  <IoHelpCircle size={20} />
                </div>
                <div className="field-content">
                  <div className="field-label">Contact DArticle Support</div>
                </div>
              </div>
              <IoChevronForward size={20} className="arrow-icon" />
            </div>

            {/* Leave a review */}
            <div className="account-field clickable">
              <div className="field-header">
                <div className="field-icon-wrapper">
                  <IoStar size={20} />
                </div>
                <div className="field-content">
                  <div className="field-label">Leave a review on Trustpilot</div>
                </div>
              </div>
              <IoChevronForward size={20} className="arrow-icon" />
            </div>

            {/* Sign out button */}
            <button className="sign-out-button">Sign out</button>

            {/* Footer links */}
            <div className="footer-links">
              <a href="#" className="footer-link">Terms of Service</a>
              <span className="footer-separator">•</span>
              <a href="#" className="footer-link">Privacy Policy</a>
              <span className="footer-separator">•</span>
              <a href="#" className="footer-link">Third Party Notices</a>
            </div>
          </div>

          {/* Right Panel: Subscription Information */}
          <div className="subscription-panel">
            <h1 className="panel-title">Subscription Information</h1>
            <div className="subscription-content">
              <p className="subscription-status">You do not currently have an active subscription.</p>
              <button className="subscribe-button">Subscribe</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
