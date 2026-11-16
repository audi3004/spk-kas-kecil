import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Message } from 'primereact/message';
import { TabView, TabPanel } from 'primereact/tabview';
const number = (v) =>
  Number(v).toLocaleString('id-ID', { maximumFractionDigits: 8 });
const tfn = (value) => '(' + value.map(number).join('; ') + ')';
export function WeightResults({ result }) {
  if (!result)
    return (
      <div className="rating-empty">
        <h3>Belum ada hasil</h3>
        <p>Lengkapi pasangan dan pilih Simpan &amp; Hitung Bobot.</p>
      </div>
    );
  const c = result.consistency;
  const matrixRows = (matrix) =>
    matrix.map((row, i) => ({
      code: result.criteria[i].code,
      ...Object.fromEntries(
        row.map((value, j) => [result.criteria[j].code, value]),
      ),
    }));
  return (
    <>
      <Message
        severity={c.consistent ? 'success' : 'warn'}
        text={
          c.consistent
            ? 'Perbandingan konsisten. Model dapat diaktifkan.'
            : 'CR melebihi 0,10. Perbaiki jawaban; model belum dapat diaktifkan.'
        }
      />
      <div className="weight-metrics">
        {[
          [
            'CR',
            (c.cr * 100).toLocaleString('id-ID', { maximumFractionDigits: 4 }) +
              '%',
          ],
          ['Batas CR', '10%'],
          ['Lambda maksimum', number(c.lambdaMax)],
          ['CI / RI', number(c.ci) + ' / ' + number(c.ri)],
        ].map(([label, value]) => (
          <div key={label}>
            <span className="muted">{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <DataTable
        value={result.weights}
        dataKey="code"
        scrollable
        tableStyle={{ minWidth: '36rem' }}
      >
        <Column field="code" header="Kode" />
        <Column field="name" header="Kriteria" />
        <Column header="Bobot" body={(row) => number(row.weight)} />
        <Column
          header="Persentase"
          body={(row) =>
            (row.weight * 100).toLocaleString('id-ID', {
              maximumFractionDigits: 3,
            }) + '%'
          }
        />
      </DataTable>
      <p className="muted text-sm mt-3">
        Total bobot: {number(result.total)}. Bobot dihitung dari jawaban;
        tampilan dibulatkan.
      </p>
      <TabView>
        <TabPanel header="Matriks Crisp">
          <DataTable
            value={matrixRows(result.crispMatrix)}
            scrollable
            tableStyle={{ minWidth: '30rem' }}
          >
            <Column field="code" header="Kriteria" />
            {result.criteria.map((item) => (
              <Column
                key={item.code}
                field={item.code}
                header={item.code}
                body={(row) => number(row[item.code])}
              />
            ))}
          </DataTable>
        </TabPanel>
        <TabPanel header="Matriks Fuzzy">
          <DataTable
            value={matrixRows(result.fuzzyMatrix)}
            scrollable
            tableStyle={{ minWidth: '52rem' }}
          >
            <Column field="code" header="Kriteria" />
            {result.criteria.map((item) => (
              <Column
                key={item.code}
                field={item.code}
                header={item.code}
                body={(row) => tfn(row[item.code])}
              />
            ))}
          </DataTable>
        </TabPanel>
        <TabPanel header="Rincian Hitungan">
          <DataTable
            value={result.weights.map((item, i) => ({
              ...item,
              mean: result.geometricMeans[i],
            }))}
            scrollable
            tableStyle={{ minWidth: '52rem' }}
          >
            <Column field="code" header="Kriteria" />
            <Column
              header="Geometric mean (l,m,u)"
              body={(row) => tfn(row.mean)}
            />
            <Column
              header="Bobot fuzzy (l,m,u)"
              body={(row) => tfn(row.fuzzy)}
            />
            <Column header="Centroid" body={(row) => number(row.centroid)} />
            <Column header="Bobot normal" body={(row) => number(row.weight)} />
          </DataTable>
          <p className="muted text-sm mt-3">
            Jumlah geometric mean: {tfn(result.geometricTotals)}. Profil:{' '}
            {result.method.id}.
          </p>
        </TabPanel>
      </TabView>
    </>
  );
}
