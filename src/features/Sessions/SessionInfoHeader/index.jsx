import React from 'react';
import PropTypes from 'prop-types';

import LinkWithQuery from 'features/Main/LinkWithQuery';
import { formatUTCDate } from 'helpers';

/**
 * Info panel shared by the session pages (roster and class list): back link, session
 * name, program, dates and the students/classes counters.
 */
const SessionInfoHeader = ({ sessionInfo, backLink }) => (
  <div className="d-flex justify-content-between mb-3 flex-column flex-sm-row">
    <div className="d-flex align-items-center mb-3">
      <LinkWithQuery to={backLink} className="mr-3 link">
        <i className="fa-solid fa-arrow-left" />
      </LinkWithQuery>
      <div>
        <h3 className="h2 mb-0 session-title">Session: {sessionInfo.name}</h3>
        <span className="text-muted small">Program: {sessionInfo.offeringName}</span>
        <p>
          {sessionInfo.startDate && (
          <span className="text-muted small">
            Start Date: {formatUTCDate(sessionInfo.startDate)}
          </span>
          )}
          {sessionInfo.endDate && (
          <span className="text-muted small ml-2">
            End Date: {formatUTCDate(sessionInfo.endDate)}
          </span>
          )}
        </p>
      </div>
    </div>

    <div className="card-container d-flex justify-content-around align-items-center">
      <div className="d-flex flex-column align-items-center">
        <p className="title">Students enrolled</p>
        <span className="value">{sessionInfo.studentsEnrolled ?? 0}</span>
      </div>
      <div className="separator mx-4" />
      <div className="d-flex flex-column align-items-center">
        <p className="title">Number of classes</p>
        <span className="value">{sessionInfo.classes?.length || 0}</span>
      </div>
    </div>
  </div>
);

SessionInfoHeader.propTypes = {
  sessionInfo: PropTypes.shape({
    name: PropTypes.string,
    offeringName: PropTypes.string,
    startDate: PropTypes.string,
    endDate: PropTypes.string,
    studentsEnrolled: PropTypes.number,
    classes: PropTypes.arrayOf(PropTypes.shape({})),
  }).isRequired,
  backLink: PropTypes.string.isRequired,
};

export default SessionInfoHeader;
