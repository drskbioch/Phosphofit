NOT PREREGISTERED: OSF registration pending. Protocol frozen locally, version/SHA-256 in docs/FREEZE_2026-12-09.md.

# Data dictionary

Columns, types and row counts are those of the files in `data/` (checked when this file was written); the meaning column is the description given with the table, left empty where none is given.

## sites

Phosphosites of the four label-confidence species on UniProt 2026_04, one row per protein position. H1/H2 use rows with in_h1h2 (published tiers) or in_h1h2_derived.

Rows: 119,250

| Column | Type | Meaning |
|---|---|---|
| species | object |  |
| accession | object | UniProtKB accession (2026_04); isoforms carry -n |
| residue | object | S, T or Y |
| position | int64 | 1-based |
| uniprot_release | object |  |
| tier | object | published Gold/Silver/Bronze (primary); empty when only the derived tiers list the position |
| tier_source | object |  |
| tier_derived | object | tier derived by our code (rice, P. falciparum) |
| tier_single_mapping | object | yeast: tier in the 'single' mapping file |
| mapping | object | mapping file(s) listing the position |
| supporting_datasets | Int64 | datasets behind the tier record |
| psm_count | Int64 | PSMs at 5% FLR |
| psm_count_source | object | where the PSM count comes from |
| min_flr | float64 | lowest FLR across datasets, where published |
| supporting_datasets_derived | Int64 |  |
| psm_count_derived | Int64 |  |
| verification_class | object | outcome of the position check |
| position_moved | bool | the position differs from the source's |
| in_h1h2 | bool | member of the primary H1/H2 positive set |
| in_h1h2_derived | bool | member of the derived-tier sensitivity set |
| traced_keep_out_of_test | bool | one of the traced yeast sites: never a test positive |
| dataset_ids | object |  |
| source_build | object |  |
| source_licence | object | licence of the source of the record |

## negatives

Candidate negative residues per definition (protocol section 5). A_strict is primary. B and C2 are built for yeast only.

Rows: 512,995

| Column | Type | Meaning |
|---|---|---|
| species | object |  |
| accession | object | UniProtKB accession (2026_04); isoforms carry -n |
| residue | object | S, T or Y |
| position | int64 | 1-based |
| uniprot_release | object |  |
| A | bool | definition A |
| A_strict | bool | definition A-strict (primary) |
| B | bool | sensitivity B (yeast) |
| C2 | bool | sensitivity C2 (yeast) |
| host_peptide_rule | bool | host-shared and host-only peptides were dropped |
| source_build | object |  |
| source_licence | object | licence of the source of the record |

## human_sites

Phosphosites of the 63-dataset human pool, one row per protein position, with first-public dates.

Rows: 247,233

| Column | Type | Meaning |
|---|---|---|
| species | object |  |
| accession | object | UniProtKB accession (2026_04); isoforms carry -n |
| position | int64 | 1-based |
| residue | object | S, T or Y |
| max_localisation_prob | float64 | highest localisation probability across pool datasets (empty: not stated) |
| supporting_datasets | int64 | datasets behind the tier record |
| dataset_ids | object |  |
| first_public | object | earliest public date of a pool dataset reporting the site |
| first_public_p050 | object | same, at probability >= 0.5 |
| first_public_p075 | object | at >= 0.75 |
| first_public_p095 | object | at >= 0.95 |
| verification_class | object | outcome of the position check |
| in_baseline_PXD012174 | bool |  |
| musitedeep_overlap_30 | object | protein at >= 30% identity to a MusiteDeep training protein: yes, no, not searched |
| uniprot_release | object |  |
| source_licence | object | licence of the source of the record |

## human_site_observations

The same sites per dataset, for the per-tool time splits.

Rows: 890,903

| Column | Type | Meaning |
|---|---|---|
| accession | object | UniProtKB accession (2026_04); isoforms carry -n |
| position | int64 | 1-based |
| residue | object | S, T or Y |
| dataset | object |  |
| verification_class | object | outcome of the position check |
| localisation_prob | float64 |  |
| public_date | object |  |
| source_licence | object | licence of the source of the record |

## human_baseline_sites

Phosphosites of PXD012174 (2019), the baseline training data.

Rows: 115,074

| Column | Type | Meaning |
|---|---|---|
| accession | object | UniProtKB accession (2026_04); isoforms carry -n |
| position | int64 | 1-based |
| residue | object | S, T or Y |
| localisation_prob_max | float64 |  |
| verification_class | object | outcome of the position check |
| dataset | object |  |
| source_licence | object | licence of the source of the record |

## human_negatives

S, T, Y of unmodified peptides after removal of every verified site of the pool, PXD012174 and BioGRID human. Scop3P is not used.

Rows: 642,273

| Column | Type | Meaning |
|---|---|---|
| accession | object | UniProtKB accession (2026_04); isoforms carry -n |
| position | int64 | 1-based |
| residue | object | S, T or Y |
| pool_dataset_ids | object |  |
| in_baseline_PXD012174 | bool |  |
| musitedeep_overlap_30 | object | protein at >= 30% identity to a MusiteDeep training protein: yes, no, not searched |
| uniprot_release | object |  |
| source_licence | object | licence of the source of the record |

## human_datasets

The 63 datasets of the human pool.

Rows: 63

| Column | Type | Meaning |
|---|---|---|
| dataset | object |  |
| public_date | object |  |
| has_peptide_table | bool |  |
| added_7_december | bool |  |
| phospho_variable_mod | object |  |
| phospho_enrichment_stated | object |  |
| has_both | object |  |
| source_licence | object | licence of the source of the record |

## proteins

Sequences (UniProt 2026_04, CC BY 4.0) of every accession used in the other tables.

Rows: 69,085

| Column | Type | Meaning |
|---|---|---|
| species | object |  |
| accession | object | UniProtKB accession (2026_04); isoforms carry -n |
| sequence | object |  |

## sources

Every input file or file group with licence and SHA-256.

Rows: 234

| Column | Type | Meaning |
|---|---|---|
| used_for | object |  |
| dataset | object |  |
| path | object |  |
| files | int64 |  |
| bytes | int64 |  |
| sha256 | object |  |
| sha256_basis | object |  |
| licence | object |  |
| licence_basis | object |  |
| version | object |  |
| url | object |  |
| retrieved | object |  |

## integrity

Position-check outcomes by class per source, with denominators. Scop3P is not included.

Rows: 73

| Column | Type | Meaning |
|---|---|---|
| source | object |  |
| class | object |  |
| records | int64 |  |
| denominator | int64 |  |
| percent | float64 |  |

## Split files (`splits/`)

| File | Rows | Columns |
|---|---|---|
| clusters_human.csv | 37,755 | `accession`, `cluster30`, `cluster50` |
| clusters_pf.csv | 3,996 | `accession`, `cluster30`, `cluster50` |
| clusters_rice.csv | 14,058 | `accession`, `cluster30`, `cluster50` |
| clusters_tg.csv | 8,571 | `accession`, `cluster30`, `cluster50` |
| clusters_yeast.csv | 4,705 | `accession`, `cluster30`, `cluster50` |
| fold_counts.csv | 1,332 | `species`, `positive_set`, `variant`, `assignment_seed`, `negatives_definition`, `fold`, `residue`, `gold`, `silver`, `bronze`, `all_tiers`, `negatives`, `prevalence_gold`, `prevalence_all` |
| fold_summary.csv | 84 | `species`, `positive_set`, `variant`, `assignment_seed`, `N_size_matched_ST`, `test_positives_ST_all_tiers`, `data_proteins_train`, `data_proteins_validation`, `data_proteins_test` |
| folds_pf.csv | 3,996 | `accession`, `data|published`, `published|id30_merged|1`, and 24 more columns named `positive set|split variant|fold assignment` (fold of the protein) or `data|positive set` (1 if the protein carries data) |
| folds_rice.csv | 14,058 | `accession`, `data|published`, `published|id30_merged|1`, and 24 more columns named `positive set|split variant|fold assignment` (fold of the protein) or `data|positive set` (1 if the protein carries data) |
| folds_tg.csv | 8,571 | `accession`, `data|published`, `published|id30_merged|1`, and 11 more columns named `positive set|split variant|fold assignment` (fold of the protein) or `data|positive set` (1 if the protein carries data) |
| folds_yeast.csv | 4,705 | `accession`, `data|published`, `published|id30_merged|1`, and 24 more columns named `positive set|split variant|fold assignment` (fold of the protein) or `data|positive set` (1 if the protein carries data) |
| leakage.csv | 888 | `species`, `positive_set`, `variant`, `assignment_seed`, `test`, `pair_of_folds`, `leaking`, `checked` |

`CHECKSUMS.txt` lists the SHA-256 of every file of `splits/`; `MMSEQS_RUNS.txt` records the clustering runs.
