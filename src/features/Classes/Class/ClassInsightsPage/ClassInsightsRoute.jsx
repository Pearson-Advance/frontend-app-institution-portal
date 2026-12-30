import React, { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Spinner } from '@openedx/paragon';

import { useClassInsightsAccess, useInstitutionIdQueryParam } from 'hooks';
import ClassInsightsPage from './index';

const ClassInsightsRoute = () => {
  const navigate = useNavigate();
  const addQueryParam = useInstitutionIdQueryParam();
  const selectedInstitution = useSelector((state) => state.main.selectedInstitution);
  const { hasAccess, isLoading } = useClassInsightsAccess();

  useEffect(() => {
    if (!isLoading && selectedInstitution?.id && !hasAccess) {
      navigate(addQueryParam('/dashboard'), { replace: true });
    }
  }, [isLoading, selectedInstitution, hasAccess, navigate, addQueryParam]);

  if (isLoading) {
    return (
      <div className="w-100 h-100 d-flex justify-content-center align-items-center py-5">
        <Spinner
          animation="border"
          className="mie-3"
          screenReaderText="loading"
        />
      </div>
    );
  }

  if (!hasAccess) {
    return null;
  }

  return <ClassInsightsPage />;
};

export default ClassInsightsRoute;
