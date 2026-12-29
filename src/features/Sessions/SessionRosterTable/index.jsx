import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import Table from 'features/Main/Table';

import { getColumns } from './columns';

const SessionRosterTable = ({
  data, count, isLoading, onUnenroll,
}) => {
  const COLUMNS = useMemo(() => getColumns({ onUnenroll }), [onUnenroll]);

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
  onUnenroll: PropTypes.func,
};

SessionRosterTable.defaultProps = {
  data: [],
  count: 0,
  isLoading: false,
  onUnenroll: () => {},
};

export default SessionRosterTable;
