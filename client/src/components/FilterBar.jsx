const FilterBar = ({ filters, setFilters, onSearch }) => {
  const onInputChange = (event) => {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const submitFilters = (event) => {
    event.preventDefault();
    onSearch?.();
  };

  return (
    <form className="filter-card" onSubmit={submitFilters}>
      <input
        type="text"
        name="location"
        placeholder="Search by city, area, or landmark"
        value={filters.location}
        onChange={onInputChange}
      />

      <select name="occupancy" value={filters.occupancy} onChange={onInputChange}>
        <option value="">All room types</option>
        <option value="Single">Single</option>
        <option value="Double">Double</option>
        <option value="Triple">Triple</option>
      </select>

      <input
        type="number"
        name="maxRent"
        placeholder="Max daily rent"
        value={filters.maxRent}
        onChange={onInputChange}
      />

      <button type="submit" className="search-btn">
        Search
      </button>
    </form>
  );
};

export default FilterBar;

