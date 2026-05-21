import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, Modal, Alert, StyleSheet, SafeAreaView } from 'react-native';
import * as FileSystem from 'expo-file-system';

const rootPath = FileSystem.documentDirectory;

export default function App() {
    const [currentPath, setCurrentPath] = useState(rootPath);
    const [files, setFiles] = useState([]);
    const [storage, setStorage] = useState({ free: 0, total: 0 });
    const [modalVisible, setModalVisible] = useState(false);
    const [modalType, setModalType] = useState('');
    const [inputValue, setInputValue] = useState('');
    const [fileContent, setFileContent] = useState('');
    const [selectedItem, setSelectedItem] = useState(null);

    useEffect(() => {
        loadFiles(currentPath);
        loadStorage();
    }, [currentPath]);

    const loadStorage = async () => {
        const free = await FileSystem.getFreeDiskStorageAsync();
        const total = await FileSystem.getTotalDiskCapacityAsync();
        setStorage({ free, total });
    };

    const loadFiles = async (path) => {
        const dirItems = await FileSystem.readDirectoryAsync(path);
        const itemsInfo = await Promise.all(
            dirItems.map(async (name) => {
                const info = await FileSystem.getInfoAsync(path + name);
                return { name, ...info };
            })
        );
        setFiles(itemsInfo);
    };

    const formatSize = (bytes) => {
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    };

    const goUp = () => {
        if (currentPath !== rootPath) {
            const parts = currentPath.split('/');
            parts.pop();
            parts.pop();
            setCurrentPath(parts.join('/') + '/');
        }
    };

    const openItem = async (item) => {
        if (item.isDirectory) {
            setCurrentPath(currentPath + item.name + '/');
        } else if (item.name.endsWith('.txt')) {
            const content = await FileSystem.readAsStringAsync(currentPath + item.name);
            setSelectedItem(item);
            setFileContent(content);
            setModalType('read');
            setModalVisible(true);
        } else {
            Alert.alert("Помилка", "Цей формат файлу не підтримується для читання");
        }
    };

    const handleCreate = async () => {
        if (!inputValue) return;

        if (modalType === 'folder') {
            await FileSystem.makeDirectoryAsync(currentPath + inputValue);
        } else if (modalType === 'file') {
            const fileName = inputValue.endsWith('.txt') ? inputValue : inputValue + '.txt';
            await FileSystem.writeAsStringAsync(currentPath + fileName, fileContent);
        }

        setModalVisible(false);
        setInputValue('');
        setFileContent('');
        loadFiles(currentPath);
    };

    const handleSaveEdit = async () => {
        await FileSystem.writeAsStringAsync(currentPath + selectedItem.name, fileContent);
        setModalVisible(false);
        loadFiles(currentPath);
        Alert.alert("Успіх", "Зміни збережено");
    };

    const confirmDelete = (item) => {
        Alert.alert(
            "Видалення",
            `Ви впевнені, що хочете видалити ${item.name}?`,
            [
                { text: "Скасувати", style: "cancel" },
                { text: "Видалити", style: "destructive", onPress: () => deleteItem(item) }
            ]
        );
    };

    const deleteItem = async (item) => {
        await FileSystem.deleteAsync(currentPath + item.name);
        loadFiles(currentPath);
    };

    const showInfo = (item) => {
        const ext = item.isDirectory ? 'Папка' : item.name.split('.').pop();
        const date = new Date(item.modificationTime * 1000).toLocaleString();

        Alert.alert(
            "Детальна інформація",
            `Назва: ${item.name}\nТип: ${ext}\nРозмір: ${formatSize(item.size)}\nМодифіковано: ${date}`
        );
    };

    const renderItem = ({ item }) => (
        <TouchableOpacity
            style={styles.item}
            onPress={() => openItem(item)}
            onLongPress={() => showInfo(item)}
        >
            <Text style={styles.itemText}>{item.isDirectory ? '📁' : '📄'} {item.name}</Text>
            <TouchableOpacity onPress={() => confirmDelete(item)} style={styles.deleteBtn}>
                <Text style={styles.deleteText}>Видалити</Text>
            </TouchableOpacity>
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.storageBox}>
                <Text style={styles.storageText}>Пам'ять пристрою:</Text>
                <Text>Загальна: {formatSize(storage.total)}</Text>
                <Text>Вільна: {formatSize(storage.free)}</Text>
                <Text>Зайнята: {formatSize(storage.total - storage.free)}</Text>
            </View>

            <View style={styles.navBox}>
                <TouchableOpacity onPress={goUp} disabled={currentPath === rootPath} style={[styles.btn, currentPath === rootPath && styles.btnDisabled]}>
                    <Text style={styles.btnText}>Вгору</Text>
                </TouchableOpacity>
                <Text style={styles.pathText} numberOfLines={1} ellipsizeMode="middle">{currentPath}</Text>
            </View>

            <View style={styles.actionBox}>
                <TouchableOpacity style={styles.btn} onPress={() => { setModalType('folder'); setModalVisible(true); }}>
                    <Text style={styles.btnText}>+ Папка</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btn} onPress={() => { setModalType('file'); setModalVisible(true); }}>
                    <Text style={styles.btnText}>+ Файл</Text>
                </TouchableOpacity>
            </View>

            <FlatList
                data={files}
                keyExtractor={(item) => item.name}
                renderItem={renderItem}
                style={styles.list}
            />

            <Modal visible={modalVisible} animationType="slide" transparent={true}>
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>
                            {modalType === 'folder' ? 'Створити папку' : modalType === 'file' ? 'Створити файл' : 'Редагувати файл'}
                        </Text>

                        {(modalType === 'folder' || modalType === 'file') && (
                            <TextInput
                                style={styles.input}
                                placeholder="Назва..."
                                value={inputValue}
                                onChangeText={setInputValue}
                            />
                        )}

                        {(modalType === 'file' || modalType === 'read') && (
                            <TextInput
                                style={[styles.input, styles.textArea]}
                                placeholder="Вміст файлу..."
                                value={fileContent}
                                onChangeText={setFileContent}
                                multiline
                            />
                        )}

                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.btn} onPress={() => {
                                setModalVisible(false);
                                setInputValue('');
                                setFileContent('');
                            }}>
                                <Text style={styles.btnText}>Скасувати</Text>
                            </TouchableOpacity>

                            <TouchableOpacity style={styles.btn} onPress={modalType === 'read' ? handleSaveEdit : handleCreate}>
                                <Text style={styles.btnText}>Зберегти</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f5f5f5', paddingTop: 40 },
    storageBox: { padding: 15, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#ddd' },
    storageText: { fontWeight: 'bold', fontSize: 16, marginBottom: 5 },
    navBox: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#e9ecef' },
    pathText: { flex: 1, marginLeft: 10, color: '#555' },
    actionBox: { flexDirection: 'row', justifyContent: 'space-around', padding: 10 },
    btn: { backgroundColor: '#007bff', padding: 10, borderRadius: 5, minWidth: 100, alignItems: 'center' },
    btnDisabled: { backgroundColor: '#a0c4ff' },
    btnText: { color: '#fff', fontWeight: 'bold' },
    list: { flex: 1 },
    item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#ddd' },
    itemText: { fontSize: 16, flex: 1 },
    deleteBtn: { backgroundColor: '#dc3545', padding: 8, borderRadius: 5 },
    deleteText: { color: '#fff' },
    modalContainer: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
    modalContent: { backgroundColor: '#fff', margin: 20, padding: 20, borderRadius: 10 },
    modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
    input: { borderWidth: 1, borderColor: '#ddd', padding: 10, borderRadius: 5, marginBottom: 15 },
    textArea: { height: 100, textAlignVertical: 'top' },
    modalActions: { flexDirection: 'row', justifyContent: 'space-between' }
});