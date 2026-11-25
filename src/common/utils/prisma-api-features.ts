export class PrismaApiFeatures {
  private where: any = {};
  private orderBy: any = { createdAt: 'desc' };
  private skip: number = 0;
  private take: number = 10;

  constructor(private readonly queryParams: Record<string, any>) {}

  filter(searchableFields: string[] = []) {
    const queryObj = { ...this.queryParams };
    const excludedFields = ['page', 'limit', 'sort', 'fields', 'search'];
    excludedFields.forEach((el) => delete queryObj[el]);

    // (ُExample ?search=ahmed)
    if (this.queryParams.search && searchableFields.length > 0) {
      this.where.OR = searchableFields.map((field) => ({
        [field]: { contains: this.queryParams.search },
      }));
    }

    // دعم المقارنات (gte, lte, gt, lt) والفلاتر المباشرة
    for (const key in queryObj) {
      const value = queryObj[key];
      if (value === undefined || value === '') continue;

      if (key.includes('[')) {
        // مثال: budgetMin[gte]=100000
        const [field, operator] = key.split('[');
        const op = operator.replace(']', ''); // gte, lte, gt, lt
        const numericValue = Number(value);

        this.where[field] = {
          ...this.where[field],
          [op]: isNaN(numericValue) ? value : numericValue,
        };
      } else {
        // تحويل القيم الرقمية لو الحقل رقمي (زي sourceId أو ownerId)
        const numericValue = Number(value);
        this.where[key] =
          !isNaN(numericValue) && key.endsWith('Id') ? numericValue : value;
      }
    }

    return this;
  }

  sort() {
    if (this.queryParams.sort) {
      const fields = this.queryParams.sort.split(',');
      this.orderBy = fields.map((field: string) => {
        const direction = field.startsWith('-') ? 'desc' : 'asc';
        const fieldName = field.replace(/^-/, '');
        return { [fieldName]: direction };
      });
    }
    return this;
  }

  // 3. تقسيم الصفحات (Pagination) - مثال: ?page=2&limit=20
  paginate() {
    const page = Math.max(1, Number(this.queryParams.page) || 1);
    const limit = Math.max(1, Number(this.queryParams.limit) || 10);

    this.skip = (page - 1) * limit;
    this.take = limit;

    return this;
  }

  build() {
    return {
      where: this.where,
      orderBy: this.orderBy,
      skip: this.skip,
      take: this.take,
    };
  }
}
