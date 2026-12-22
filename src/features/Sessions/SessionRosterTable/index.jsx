import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import Table from 'features/Main/Table';

import { getColumns } from './columns';

const SessionRosterTable = ({ data, count, isLoading }) => {
  const COLUMNS = useMemo(() => getColumns(), []);

  return (
    <Table
      isLoading={isLoading}
      isSortable
      columns={COLUMNS}
      itemCount={count}
      data={data}
      text="No students were found."
    />
  );
};

SessionRosterTable.propTypes = {
  data: PropTypes.arrayOf(PropTypes.shape({})),
  count: PropTypes.number,
  isLoading: PropTypes.bool,
};

SessionRosterTable.defaultProps = {
  data: [],
  count: 0,
  isLoading: false,
};

export default SessionRosterTable;
